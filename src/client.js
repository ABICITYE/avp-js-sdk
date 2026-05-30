/**
 * AVP SDK — Main client.
 *
 * Usage:
 *   import { AVPClient } from 'avp-wallet-sdk'
 *
 *   const client = new AVPClient('https://avp-protocol.onrender.com')
 *   const challenge = await client.challenge('0xYourWallet', 'ethereum')
 *   const result    = await client.verify(challenge, { signature: '0x...' })
 *   const info      = await client.validate(result.jwtToken)
 */

import { Challenge, VerifyResult, TokenInfo, OperatorInfo } from './models.js';
import {
  AVPError, AVPConnectionError, AVPAuthError,
  AVPRateLimitError, AVPSybilError, AVPChallengeError, AVPTokenError
} from './errors.js';

const DEFAULT_TIMEOUT = 30000; // 30 seconds
const DEFAULT_RETRIES = 3;

export class AVPClient {
  /**
   * @param {string} baseUrl  - Base URL of your AVP instance
   * @param {object} options  - Optional: { timeout, retries }
   */
  constructor(baseUrl = 'https://avp-protocol.onrender.com', options = {}) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.timeout = options.timeout ?? DEFAULT_TIMEOUT;
    this.retries = options.retries ?? DEFAULT_RETRIES;
  }

  // ─────────────────────────────────────────────
  // Public methods
  // ─────────────────────────────────────────────

  /**
   * Check if the AVP server is healthy.
   * @returns {Promise<object>}
   */
  async health() {
    return this._get('/health');
  }

  /**
   * Request a challenge message to sign with your wallet.
   * @param {string} walletAddress - EVM address or Solana public key
   * @param {string} chain         - 'ethereum' | 'polygon' | 'bsc' | 'solana'
   * @returns {Promise<Challenge>}
   */
  async challenge(walletAddress, chain) {
    const data = await this._post('/challenge', { wallet_address: walletAddress, chain });
    return new Challenge({
      challengeId: data.challenge_id,
      message: data.message,
      expiresAt: data.expires_at,
      chain: data.chain,
      walletAddress,
    });
  }

  /**
   * Submit a signed challenge for verification.
   * @param {Challenge} challenge          - Challenge from client.challenge()
   * @param {object}   options
   * @param {string}   options.signature        - Wallet signature of challenge.message
   * @param {string}   [options.operatorId]     - Optional operator ID for trust boost
   * @param {string}   [options.deviceFingerprint] - Optional device fingerprint
   * @returns {Promise<VerifyResult>}
   */
  async verify(challenge, { signature, operatorId = null, deviceFingerprint = null } = {}) {
    if (!signature) throw new AVPError('signature is required');

    const payload = {
      challenge_id: challenge.challengeId,
      wallet_address: challenge.walletAddress,
      chain: challenge.chain,
      signature,
    };
    if (operatorId) payload.operator_id = operatorId;
    if (deviceFingerprint) payload.device_fingerprint = deviceFingerprint;

    const data = await this._post('/verify', payload);

    if (!data.success) {
      this._raiseVerifyError(data.error || 'Verification failed');
    }

    return new VerifyResult({
      success: data.success,
      walletAddress: data.wallet_address,
      trustScore: data.trust_score,
      trustTier: data.trust_tier,
      permissions: data.permissions,
      jwtToken: data.jwt_token,
      error: data.error,
    });
  }

  /**
   * Validate a JWT token issued by AVP.
   * @param {string} token - JWT token from VerifyResult.jwtToken
   * @returns {Promise<TokenInfo>}
   */
  async validate(token) {
    const data = await this._get(`/validate?token=${encodeURIComponent(token)}`);
    if (!data.valid) {
      throw new AVPTokenError(data.error || 'Invalid or expired token');
    }
    return new TokenInfo({
      valid: data.valid,
      walletAddress: data.wallet_address,
      trustTier: data.trust_tier,
      permissions: data.permissions,
      error: data.error,
    });
  }

  /**
   * Register an operator with a stake amount.
   * @param {string} operatorId   - Unique identifier
   * @param {number} stakeAmount  - ETH-equivalent stake (min 0.1)
   * @returns {Promise<OperatorInfo>}
   */
  async registerOperator(operatorId, stakeAmount) {
    const data = await this._post(
      `/operators/register?operator_id=${operatorId}&stake_amount=${stakeAmount}`,
      {}
    );
    return new OperatorInfo({
      operatorId: data.operator_id,
      stakeAmount: data.stake_amount,
      slashCount: 0,
      verifiedCount: 0,
      trustMultiplier: data.trust_multiplier,
    });
  }

  /**
   * Get operator stats.
   * @param {string} operatorId
   * @returns {Promise<OperatorInfo>}
   */
  async getOperator(operatorId) {
    const data = await this._get(`/operators/${operatorId}`);
    return new OperatorInfo({
      operatorId: data.operator_id,
      stakeAmount: data.stake_amount,
      slashCount: data.slash_count,
      verifiedCount: data.verified_count,
      trustMultiplier: data.trust_multiplier,
    });
  }

  /**
   * Convenience: challenge + verify in one call.
   * Note: In production, sign the challenge message with your wallet first.
   * Use TEST_ prefixed signatures for development.
   */
  async quickVerify(walletAddress, chain, signature, options = {}) {
    const ch = await this.challenge(walletAddress, chain);
    return this.verify(ch, { signature, ...options });
  }

  // ─────────────────────────────────────────────
  // Internal helpers
  // ─────────────────────────────────────────────

  async _post(path, body) {
    return this._request(this.baseUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async _get(path) {
    return this._request(this.baseUrl + path, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });
  }

  async _request(url, options) {
    let lastError;
    for (let attempt = 0; attempt < this.retries; attempt++) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeout);

        const res = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(timer);

        const data = await res.json();

        if (!res.ok) {
          if (res.status === 429) {
            throw new AVPRateLimitError(
              data.detail || 'Rate limited',
              data.retry_after ?? null
            );
          }
          throw new AVPError(data.detail || `HTTP ${res.status}`);
        }

        return data;
      } catch (err) {
        if (err instanceof AVPError) throw err;
        lastError = err;
        if (attempt < this.retries - 1) {
          await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 1000));
        }
      }
    }
    throw new AVPConnectionError(
      `Could not reach AVP server at ${this.baseUrl}: ${lastError?.message}`
    );
  }

  _raiseVerifyError(error) {
    const e = error.toLowerCase();
    if (e.includes('signature')) throw new AVPAuthError(error);
    if (e.includes('challenge') || e.includes('expired')) throw new AVPChallengeError(error);
    if (e.includes('rate')) throw new AVPRateLimitError(error);
    if (e.includes('sybil')) throw new AVPSybilError(error);
    throw new AVPError(error);
  }
}
