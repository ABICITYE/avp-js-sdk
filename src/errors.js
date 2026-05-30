/**
 * AVP SDK — Custom error classes.
 * Each error type maps to a specific failure mode.
 */

export class AVPError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AVPError';
  }
}

export class AVPConnectionError extends AVPError {
  constructor(message) {
    super(message);
    this.name = 'AVPConnectionError';
  }
}

export class AVPAuthError extends AVPError {
  constructor(message) {
    super(message);
    this.name = 'AVPAuthError';
  }
}

export class AVPRateLimitError extends AVPError {
  constructor(message, retryAfter = null) {
    super(message);
    this.name = 'AVPRateLimitError';
    this.retryAfter = retryAfter;
  }
}

export class AVPSybilError extends AVPError {
  constructor(message) {
    super(message);
    this.name = 'AVPSybilError';
  }
}

export class AVPChallengeError extends AVPError {
  constructor(message) {
    super(message);
    this.name = 'AVPChallengeError';
  }
}

export class AVPTokenError extends AVPError {
  constructor(message) {
    super(message);
    this.name = 'AVPTokenError';
  }
}
