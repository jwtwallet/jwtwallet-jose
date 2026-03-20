import type { JWKSCacheInput, ExportedJWKSCache } from './types.js';

/**
 * Check if cache is fresh and valid
 */
export function isFreshCache(input: JWKSCacheInput, cacheMaxAge: number): input is ExportedJWKSCache {
  if (!('uat' in input) || typeof input.uat !== 'number') return false;
  if (Date.now() - input.uat >= cacheMaxAge) return false;
  if (!('jwks' in input) || !input.jwks?.keys) return false;
  return true;
}
