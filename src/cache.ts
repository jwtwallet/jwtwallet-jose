import type { JWKSCacheInput, ExportedJWKSCache } from './types.js';

/**
 * Check if cache is fresh and valid
 */
export function isFreshCache(
  input: JWKSCacheInput,
  cacheMaxAge: number
): input is ExportedJWKSCache {
  if (!('uat' in input) || typeof input.uat !== 'number') return false;
  if (Date.now() - input.uat >= cacheMaxAge) return false;
  if (!('jwks' in input)) return false;
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- runtime safety check
  if (!input.jwks || !('keys' in input.jwks)) return false;
  return true;
}
