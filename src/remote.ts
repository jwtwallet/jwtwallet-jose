import * as jose from 'jose';
import type {
  JWTWalletJWKS,
  JWTWalletOptions,
  JWTWalletKeySet,
  JWKSCacheInput,
  FetchImplementation,
} from './types.js';
import { customFetch, jwksCache } from './types.js';
import { JWTWalletError, JWTWalletTrustError, JWTWalletRevokedError } from './errors.js';
import { verifyTrust } from './verify.js';
import { isFreshCache } from './cache.js';

/**
 * Internal class that manages the remote JWKS
 */
class RemoteJWTWalletSet {
  #issuer: string;
  #url: URL;
  #timeoutDuration: number;
  #cooldownDuration: number;
  #cacheMaxAge: number;
  #jwksTimestamp?: number;
  #pendingFetch?: Promise<void>;
  #headers: Headers;
  #customFetch?: FetchImplementation;
  #local?: jose.GetKeyFunction<jose.JWSHeaderParameters, jose.FlattenedJWSInput>;
  #cache?: JWKSCacheInput;
  #jwks?: JWTWalletJWKS;

  constructor(issuer: string | URL, options?: JWTWalletOptions) {
    const issuerUrl = typeof issuer === 'string' ? new URL(issuer) : issuer;
    this.#issuer = issuerUrl.origin;
    this.#url = new URL('/.well-known/jwks.json', issuerUrl);

    this.#timeoutDuration = options?.timeoutDuration ?? 5000;
    this.#cooldownDuration = options?.cooldownDuration ?? 30000;
    this.#cacheMaxAge = options?.cacheMaxAge ?? 600000;

    this.#headers = new Headers(options?.headers);
    if (!this.#headers.has('accept')) {
      this.#headers.set('accept', 'application/json');
      this.#headers.append('accept', 'application/jwk-set+json');
    }

    this.#customFetch = options?.[customFetch];

    if (options?.[jwksCache] !== undefined) {
      this.#cache = options[jwksCache];
      if (isFreshCache(this.#cache, this.#cacheMaxAge)) {
        this.#jwksTimestamp = this.#cache.uat;
        this.#jwks = this.#cache.jwks;
        this.#local = jose.createLocalJWKSet(this.#cache.jwks);
      }
    }
  }

  coolingDown(): boolean {
    return typeof this.#jwksTimestamp === 'number'
      ? Date.now() < this.#jwksTimestamp + this.#cooldownDuration
      : false;
  }

  fresh(): boolean {
    return typeof this.#jwksTimestamp === 'number'
      ? Date.now() < this.#jwksTimestamp + this.#cacheMaxAge
      : false;
  }

  pendingFetch(): boolean {
    return !!this.#pendingFetch;
  }

  jwks(): JWTWalletJWKS | undefined {
    return this.#jwks;
  }

  async reload(): Promise<void> {
    const fetchImpl = this.#customFetch ?? fetch;

    this.#pendingFetch ??= (async () => {
      const response = await fetchImpl(this.#url.href, {
        method: 'GET',
        signal: AbortSignal.timeout(this.#timeoutDuration),
        redirect: 'manual',
        headers: this.#headers,
      });

      if (response.status !== 200) {
        throw new JWTWalletError(`Expected 200 OK, got ${String(response.status)}`);
      }

      const json = (await response.json()) as JWTWalletJWKS;

      // Verify JWTWallet trust chain if extension present
      if (json.jwtwallet) {
        const trusted = await verifyTrust(json, this.#issuer);
        if (!trusted) {
          throw new JWTWalletTrustError('JWKS trust verification failed');
        }
      }

      this.#jwks = json;
      this.#local = jose.createLocalJWKSet(json);
      this.#jwksTimestamp = Date.now();

      if (this.#cache) {
        this.#cache.uat = Date.now();
        this.#cache.jwks = json;
      }

      this.#pendingFetch = undefined;
    })().catch((err: unknown) => {
      this.#pendingFetch = undefined;
      throw err;
    });

    await this.#pendingFetch;
  }

  async getKey(
    protectedHeader: jose.JWSHeaderParameters,
    token: jose.FlattenedJWSInput
  ): Promise<jose.CryptoKey | jose.KeyObject> {
    if (!this.#local || !this.fresh()) {
      await this.reload();
    }

    // Check revocation
    const kid = protectedHeader.kid;
    if (kid && this.#jwks?.jwtwallet?.revoked?.includes(kid)) {
      throw new JWTWalletRevokedError(kid);
    }

    try {
      if (!this.#local) {
        throw new JWTWalletError('JWKS not loaded');
      }
      return (await this.#local(protectedHeader, token)) as jose.CryptoKey | jose.KeyObject;
    } catch (err) {
      if (err instanceof jose.errors.JWKSNoMatchingKey && !this.coolingDown()) {
        await this.reload();
        if (!this.#local) {
          throw new JWTWalletError('JWKS not loaded after reload');
        }
        return (await this.#local(protectedHeader, token)) as jose.CryptoKey | jose.KeyObject;
      }
      throw err;
    }
  }
}

/**
 * Creates a JWTWallet-aware remote JWKS verifier.
 * Drop-in compatible with jose.jwtVerify().
 *
 * @param issuer - The issuer URL (e.g., 'https://abc123.jwtwallet.com')
 * @param options - Configuration options
 */
export function createJwtWallet(issuer: string | URL, options?: JWTWalletOptions): JWTWalletKeySet {
  const set = new RemoteJWTWalletSet(issuer, options);

  const keySet = async (protectedHeader: jose.JWSHeaderParameters, token: jose.FlattenedJWSInput) =>
    set.getKey(protectedHeader, token);

  Object.defineProperties(keySet, {
    coolingDown: {
      get: () => set.coolingDown(),
      enumerable: true,
      configurable: false,
    },
    fresh: {
      get: () => set.fresh(),
      enumerable: true,
      configurable: false,
    },
    reloading: {
      get: () => set.pendingFetch(),
      enumerable: true,
      configurable: false,
    },
    reload: {
      value: () => set.reload(),
      enumerable: true,
      configurable: false,
      writable: false,
    },
    jwks: {
      value: () => set.jwks(),
      enumerable: true,
      configurable: false,
      writable: false,
    },
  });

  return keySet as JWTWalletKeySet;
}
