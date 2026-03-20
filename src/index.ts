import * as jose from 'jose';

// ============ TYPES ============

interface JWTWalletExtension {
  version: number;
  accountPublicKey: jose.JWK;
  signature: string;
  revoked?: string[];
}

interface JWTWalletJWKS extends jose.JSONWebKeySet {
  jwtwallet?: JWTWalletExtension;
}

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

export interface ExportedJWKSCache {
  jwks: JWTWalletJWKS;
  uat: number;
}

export type JWKSCacheInput = ExportedJWKSCache | Record<string, never>;

// ============ ERRORS ============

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

// ============ REMOTE JWKS CLASS ============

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
        throw new JWTWalletError(`Expected 200 OK, got ${response.status}`);
      }

      const json: JWTWalletJWKS = await response.json();
      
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
    })().catch((err) => {
      this.#pendingFetch = undefined;
      throw err;
    });

    await this.#pendingFetch;
  }

  async getKey(
    protectedHeader: jose.JWSHeaderParameters,
    token: jose.FlattenedJWSInput
  ): Promise<jose.CryptoKey | jose.KeyLike> {
    if (!this.#local || !this.fresh()) {
      await this.reload();
    }

    // Check revocation
    const kid = protectedHeader.kid;
    if (kid && this.#jwks?.jwtwallet?.revoked?.includes(kid)) {
      throw new JWTWalletRevokedError(kid);
    }

    try {
      return await this.#local!(protectedHeader, token);
    } catch (err) {
      if (err instanceof jose.errors.JWKSNoMatchingKey && !this.coolingDown()) {
        await this.reload();
        return this.#local!(protectedHeader, token);
      }
      throw err;
    }
  }
}

// ============ HELPER FUNCTIONS ============

function isFreshCache(input: JWKSCacheInput, cacheMaxAge: number): input is ExportedJWKSCache {
  if (!('uat' in input) || typeof input.uat !== 'number') return false;
  if (Date.now() - input.uat >= cacheMaxAge) return false;
  if (!('jwks' in input) || !input.jwks?.keys) return false;
  return true;
}

async function verifyTrust(jwks: JWTWalletJWKS, issuer: string): Promise<boolean> {
  const { jwtwallet } = jwks;
  if (!jwtwallet) return true;

  const { accountPublicKey, signature } = jwtwallet;

  // 1. Verify URL account ID matches public key hash
  const expectedAccountId = await computeAccountId(accountPublicKey);
  const urlAccountId = extractAccountIdFromIssuer(issuer);

  if (expectedAccountId !== urlAccountId) {
    return false;
  }

  // 2. Verify signature over (keys || accountPublicKey || issuer)
  const payload = buildSignedPayload(jwks.keys, accountPublicKey, issuer);
  
  try {
    const publicKey = await jose.importJWK(
      accountPublicKey,
      (accountPublicKey.alg as string) || 'ES256'
    );

    const payloadBytes = new TextEncoder().encode(payload);
    const signatureBytes = jose.base64url.decode(signature);

    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey as CryptoKey,
      signatureBytes,
      payloadBytes
    );

    return valid;
  } catch {
    return false;
  }
}

async function computeAccountId(accountPublicKey: jose.JWK): Promise<string> {
  const canonical = canonicalize(accountPublicKey);
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canonical)
  );
  return jose.base64url.encode(new Uint8Array(hash)).slice(0, 20);
}

function extractAccountIdFromIssuer(issuer: string): string {
  const url = new URL(issuer);
  return url.hostname.split('.')[0];
}

function buildSignedPayload(
  keys: jose.JWK[],
  accountPublicKey: jose.JWK,
  issuer: string
): string {
  return canonicalize(keys) + canonicalize(accountPublicKey) + issuer;
}

function canonicalize(obj: unknown): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }

  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalize).join(',') + ']';
  }

  const keys = Object.keys(obj).sort();
  const pairs = keys.map(
    (k) => `${JSON.stringify(k)}:${canonicalize((obj as Record<string, unknown>)[k])}`
  );
  return '{' + pairs.join(',') + '}';
}

// ============ MAIN EXPORT ============

export interface JWTWalletKeySet {
  (protectedHeader: jose.JWSHeaderParameters, token: jose.FlattenedJWSInput): Promise<jose.CryptoKey | jose.KeyLike>;
  coolingDown: boolean;
  fresh: boolean;
  reloading: boolean;
  reload: () => Promise<void>;
  jwks: () => JWTWalletJWKS | undefined;
}

/**
 * Creates a JWTWallet-aware remote JWKS verifier.
 * Drop-in compatible with jose.jwtVerify().
 *
 * @param issuer - The issuer URL (e.g., 'https://abc123.jwtwallet.com')
 * @param options - Configuration options
 */
export function createJwtWallet(
  issuer: string | URL,
  options?: JWTWalletOptions
): JWTWalletKeySet {
  const set = new RemoteJWTWalletSet(issuer, options);

  const keySet = async (
    protectedHeader: jose.JWSHeaderParameters,
    token: jose.FlattenedJWSInput
  ) => set.getKey(protectedHeader, token);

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

export type { JWTWalletJWKS, JWTWalletExtension };
