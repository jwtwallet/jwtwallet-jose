// Main export
export { createJwtWallet } from './remote.js';

// Types
export type {
  JWTWalletJWKS,
  JWTWalletExtension,
  JWTWalletOptions,
  JWTWalletKeySet,
  JWKSCacheInput,
  ExportedJWKSCache,
  FetchImplementation,
} from './types.js';

// Symbols
export { customFetch, jwksCache } from './types.js';

// Errors
export {
  JWTWalletError,
  JWTWalletTrustError,
  JWTWalletRevokedError,
} from './errors.js';

// Utils (for testing)
export {
  computeAccountId,
  extractAccountIdFromIssuer,
  buildSignedPayload,
} from './utils.js';

// Verify (for testing)
export { verifyTrust } from './verify.js';

// Cache (for testing)
export { isFreshCache } from './cache.js';
