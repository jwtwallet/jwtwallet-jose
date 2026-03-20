export class JWTWalletError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JWTWalletError';
  }
}

export class JWTWalletTrustError extends JWTWalletError {
  constructor(message: string) {
    super(message);
    this.name = 'JWTWalletTrustError';
  }
}

export class JWTWalletRevokedError extends JWTWalletError {
  constructor(kid: string) {
    super(`Key "${kid}" has been revoked`);
    this.name = 'JWTWalletRevokedError';
  }
}
