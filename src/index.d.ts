/**
 * AVP Wallet SDK — TypeScript type definitions
 */

export declare class AVPError extends Error {
  name: string;
}

export declare class AVPConnectionError extends AVPError {}
export declare class AVPAuthError extends AVPError {}
export declare class AVPSybilError extends AVPError {}
export declare class AVPChallengeError extends AVPError {}
export declare class AVPTokenError extends AVPError {}

export declare class AVPRateLimitError extends AVPError {
  retryAfter: number | null;
}

export declare class Challenge {
  challengeId: string;
  message: string;
  expiresAt: number;
  chain: string;
  walletAddress: string;
  isExpired(): boolean;
  toString(): string;
}

export declare class VerifyResult {
  success: boolean;
  walletAddress: string;
  trustScore: number;
  trustTier: 'sovereign' | 'verified' | 'basic' | 'untrusted';
  permissions: string[];
  jwtToken: string | null;
  error: string | null;
  readonly isSovereign: boolean;
  readonly isVerified: boolean;
  can(permission: string): boolean;
  toString(): string;
}

export declare class TokenInfo {
  valid: boolean;
  walletAddress: string | null;
  trustTier: string | null;
  permissions: string[] | null;
  error: string | null;
  toString(): string;
}

export declare class OperatorInfo {
  operatorId: string;
  stakeAmount: number;
  slashCount: number;
  verifiedCount: number;
  trustMultiplier: number;
  readonly isActive: boolean;
  readonly slashRate: number;
}

export interface AVPClientOptions {
  timeout?: number;
  retries?: number;
}

export interface VerifyOptions {
  signature: string;
  operatorId?: string;
  deviceFingerprint?: string;
}

export declare class AVPClient {
  constructor(baseUrl?: string, options?: AVPClientOptions);
  health(): Promise<{ status: string; protocol: string; version: string }>;
  challenge(walletAddress: string, chain: string): Promise<Challenge>;
  verify(challenge: Challenge, options: VerifyOptions): Promise<VerifyResult>;
  validate(token: string): Promise<TokenInfo>;
  registerOperator(operatorId: string, stakeAmount: number): Promise<OperatorInfo>;
  getOperator(operatorId: string): Promise<OperatorInfo>;
  quickVerify(walletAddress: string, chain: string, signature: string, options?: Omit<VerifyOptions, 'signature'>): Promise<VerifyResult>;
}

export declare const VERSION: string;
