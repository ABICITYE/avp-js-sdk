/**
 * AVP JS SDK — Test suite
 * Tests against the live Render API.
 * Run: node tests/test.js
 */

// Node.js 18+ has fetch built in. For older versions, use node-fetch.
import { AVPClient, AVPAuthError, AVPChallengeError, AVPTokenError } from '../src/index.js';

const BASE_URL = 'https://avp-protocol.onrender.com';
const WALLET = '0xJSSDKTestWallet001';
const CHAIN = 'ethereum';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`✗ ${name}: ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

async function run() {
  const client = new AVPClient(BASE_URL);

  await test('health check returns ok', async () => {
    const h = await client.health();
    assert(h.status === 'ok', `Expected ok, got ${h.status}`);
    assert(h.protocol === 'AVP');
  });

  await test('challenge returns Challenge object', async () => {
    const ch = await client.challenge(WALLET, CHAIN);
    assert(ch.challengeId, 'No challenge ID');
    assert(ch.message.includes(WALLET), 'Message missing wallet');
    assert(ch.chain === CHAIN, 'Wrong chain');
    assert(!ch.isExpired(), 'Challenge already expired');
  });

  await test('challenge toString works', async () => {
    const ch = await client.challenge(WALLET, CHAIN);
    assert(ch.toString().includes('Challenge('), 'Bad toString');
  });

  await test('verify returns VerifyResult', async () => {
    const ch = await client.challenge(WALLET, CHAIN);
    const result = await client.verify(ch, { signature: 'TEST_js_sdk_test' });
    assert(result.success, 'Verification failed');
    assert(result.trustScore >= 40, `Score too low: ${result.trustScore}`);
    assert(result.jwtToken, 'No JWT token');
    assert(result.permissions.length > 0, 'No permissions');
  });

  await test('verify with device fingerprint boosts score', async () => {
    const ch = await client.challenge(WALLET, CHAIN);
    const result = await client.verify(ch, {
      signature: 'TEST_js_fp',
      deviceFingerprint: 'js-sdk-test-fp-001'
    });
    assert(result.trustScore >= 50, `Expected >=50, got ${result.trustScore}`);
  });

  await test('VerifyResult properties work', async () => {
    const ch = await client.challenge(WALLET, CHAIN);
    const result = await client.verify(ch, { signature: 'TEST_props' });
    assert(typeof result.isSovereign === 'boolean');
    assert(typeof result.isVerified === 'boolean');
    assert(result.can('read'), 'Missing read permission');
  });

  await test('bad signature throws AVPAuthError', async () => {
    const ch = await client.challenge(WALLET, CHAIN);
    try {
      await client.verify(ch, { signature: 'BAD_SIGNATURE' });
      throw new Error('Should have thrown');
    } catch (err) {
      assert(err instanceof AVPAuthError, `Expected AVPAuthError, got ${err.name}`);
    }
  });

  await test('replay attack throws AVPChallengeError', async () => {
    const ch = await client.challenge(WALLET, CHAIN);
    await client.verify(ch, { signature: 'TEST_first_use' });
    try {
      await client.verify(ch, { signature: 'TEST_replay' });
      throw new Error('Should have thrown');
    } catch (err) {
      assert(err instanceof AVPChallengeError, `Expected AVPChallengeError, got ${err.name}`);
    }
  });

  await test('validate returns TokenInfo', async () => {
    const ch = await client.challenge(WALLET, CHAIN);
    const result = await client.verify(ch, { signature: 'TEST_validate' });
    const info = await client.validate(result.jwtToken);
    assert(info.valid, 'Token not valid');
    assert(info.walletAddress === WALLET, 'Wrong wallet address');
    assert(info.trustTier, 'Missing trust tier');
  });

  await test('invalid token throws AVPTokenError', async () => {
    try {
      await client.validate('invalid.token.here');
      throw new Error('Should have thrown');
    } catch (err) {
      assert(err instanceof AVPTokenError, `Expected AVPTokenError, got ${err.name}`);
    }
  });

  await test('quickVerify works', async () => {
    const result = await client.quickVerify(WALLET, 'polygon', 'TEST_quick_js');
    assert(result.success, 'quickVerify failed');
    assert(result.jwtToken, 'No JWT from quickVerify');
  });

  await test('operator register and get', async () => {
    const op = await client.registerOperator('js-sdk-test-op', 1.0);
    assert(op.operatorId === 'js-sdk-test-op');
    assert(op.isActive, 'Operator not active');
    assert(op.slashRate === 0, 'Unexpected slash rate');
  });

  await test('Solana chain works', async () => {
    const ch = await client.challenge('DYw8jCTfwHNRJhhmFcbXvVDTqWMEVFBX6ZKUmG3LZSQ', 'solana');
    assert(ch.chain === 'solana');
  });

  console.log(`\n${'='.repeat(50)}`);
  console.log(`  ${passed} passed, ${failed} failed`);
  if (failed === 0) {
    console.log('  ALL JS SDK TESTS PASSING ✓');
  }
  console.log('='.repeat(50));

  if (failed > 0) process.exit(1);
}

run().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
