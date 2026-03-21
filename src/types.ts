import * as jose from 'jose';

// ============ JWKS Types ============

export interface JWTWalletExtension {
  version: number;
  accountPublicKey: jose.JWK;
  signature: string;
  revoked?: string[];
}

export interface JWTWalletJWKS extends jose.JSONWebKeySet {
  jwtwallet?: JWTWalletExtension;
}

// ============ Options ============

export const customFetch: unique symbol = Symbol('customFetch');
export const jwksCache: unique symbol = Symbol('jwksCache');

export interface JWTWalletOptions {
  /** Timeout (in milliseconds) for the HTTP request. Default is 5000. */
  timeoutDuration?: number;
  /** Duration (in milliseconds) for which no more HTTP requests will be triggered after a previous successful fetch. Default is 30000. */
  cooldownDuration?: number;
  /** Maximum time (in milliseconds) between successful HTTP requests. Default is 600000. */
  cacheMaxAge?: number;
  /** Headers to be sent with the HTTP request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation. */
  [customFetch]?: FetchImplementation;
  /** External JWKS cache for serverless environments. */
  [jwksCache]?: JWKSCacheInput;
}

export type FetchImplementation = (
  url: string,
  options: {
    headers: Headers;
    method: 'GET';
    redirect: 'manual';
    signal: AbortSignal;
  }
) => Promise<Response>;

// ============ Cache Types ============

export interface ExportedJWKSCache {
  jwks: JWTWalletJWKS;
  uat: number;
}

export type JWKSCacheInput = ExportedJWKSCache | Record<string, never>;

// ============ Key Set Type ============

export interface JWTWalletKeySet {
  (
    protectedHeader: jose.JWSHeaderParameters,
    token: jose.FlattenedJWSInput
  ): Promise<jose.CryptoKey | jose.KeyObject>;
  coolingDown: boolean;
  fresh: boolean;
  reloading: boolean;
  reload: () => Promise<void>;
  jwks: () => JWTWalletJWKS | undefined;
}
