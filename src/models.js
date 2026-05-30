/**
 * AVP SDK — Response models.
 * Clean JavaScript objects returned from every client method.
 */

export class Challenge {
  constructor({ challengeId, message, expiresAt, chain, walletAddress }) {
    this.challengeId = challengeId;
    this.message = message;
    this.expiresAt = expiresAt;
    this.chain = chain;
    this.walletAddress = walletAddress;
  }

  isExpired() {
    return Date.now() / 1000 > this.expiresAt;
  }

  toString() {
    return `Challenge(id=${this.challengeId.slice(0, 8)}..., chain=${this.chain}, wallet=${this.walletAddress.slice(0, 10)}...)`;
  }
}

export class VerifyResult {
  constructor({ success, walletAddress, trustScore, trustTier, permissions, jwtToken = null, error = null }) {
    this.success = success;
    this.walletAddress = walletAddress;
    this.trustScore = trustScore;
    this.trustTier = trustTier;
    this.permissions = permissions;
    this.jwtToken = jwtToken;
    this.error = error;
  }

  get isSovereign() {
    return this.trustTier === 'sovereign';
  }

  get isVerified() {
    return this.trustTier === 'sovereign' || this.trustTier === 'verified';
  }

  can(permission) {
    return this.permissions.includes(permission);
  }

  toString() {
    return `VerifyResult(wallet=${this.walletAddress.slice(0, 10)}..., score=${this.trustScore}, tier=${this.trustTier})`;
  }
}

export class TokenInfo {
  constructor({ valid, walletAddress = null, trustTier = null, permissions = null, error = null }) {
    this.valid = valid;
    this.walletAddress = walletAddress;
    this.trustTier = trustTier;
    this.permissions = permissions;
    this.error = error;
  }

  toString() {
    if (this.valid) {
      return `TokenInfo(valid=true, wallet=${this.walletAddress?.slice(0, 10)}..., tier=${this.trustTier})`;
    }
    return `TokenInfo(valid=false, error=${this.error})`;
  }
}

export class OperatorInfo {
  constructor({ operatorId, stakeAmount, slashCount, verifiedCount, trustMultiplier }) {
    this.operatorId = operatorId;
    this.stakeAmount = stakeAmount;
    this.slashCount = slashCount;
    this.verifiedCount = verifiedCount;
    this.trustMultiplier = trustMultiplier;
  }

  get isActive() {
    return this.stakeAmount >= 0.1;
  }

  get slashRate() {
    const total = this.verifiedCount + this.slashCount;
    return total > 0 ? this.slashCount / total : 0;
  }
}
