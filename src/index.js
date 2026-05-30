/**
 * avp-wallet-sdk
 * JavaScript client for the AVP Agent Verification Protocol
 *
 * @version 1.0.0
 * @author Oyewole Emmanuel Abiodun
 */

export { AVPClient } from './client.js';
export { Challenge, VerifyResult, TokenInfo, OperatorInfo } from './models.js';
export {
  AVPError,
  AVPConnectionError,
  AVPAuthError,
  AVPRateLimitError,
  AVPSybilError,
  AVPChallengeError,
  AVPTokenError,
} from './errors.js';

export const VERSION = '1.0.0';
