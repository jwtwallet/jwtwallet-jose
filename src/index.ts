import * as jose from 'jose';

interface JWTWalletExtension {
  version: number;
  accountPublicKey: jose.JWK;
  signature: string;
  revoked?: string[];
}

interface JWTWalletJWKS extends jose.JSONWebKeySet {
  jwtwallet?: JWTWalletExtension;
}

/**
 * Creates a JWTWallet-aware remote JWKS verifier
 * Drop-in compatible with jose.jwtVerify()
 */
export function createJwtWallet(
  issuer: string | URL
): jose.GetKeyFunction<jose.JWSHeaderParameters, jose.FlattenedJWSInput> {
  
  const issuerUrl = typeof issuer === 'string' ? new URL(issuer) : issuer;
  const jwksUrl = new URL('/.well-known/jwks.json', issuerUrl);
  
  let cachedJwks: JWTWalletJWKS | null = null;
  let cachedKeySet: jose.GetKeyFunction<jose.JWSHeaderParameters, jose.FlattenedJWSInput> | null = null;
  
  return async (protectedHeader, token) => {
    if (!cachedJwks) {
      cachedJwks = await fetch(jwksUrl).then(r => r.json());
      
      if (cachedJwks.jwtwallet) {
        const trusted = await verifyJWTWalletTrust(cachedJwks, issuerUrl.origin);
        if (!trusted) {
          throw new Error('JWTWallet trust verification failed');
        }
      }
      
      cachedKeySet = jose.createLocalJWKSet(cachedJwks);
    }
    
    const kid = protectedHeader.kid;
    if (kid && cachedJwks.jwtwallet?.revoked?.includes(kid)) {
      throw new Error(`Key ${kid} has been revoked`);
    }
    
    return cachedKeySet!(protectedHeader, token);
  };
}

/**
 * Verifies the JWTWallet trust chain
 */
async function verifyJWTWalletTrust(
  jwks: JWTWalletJWKS,
  issuer: string
): Promise<boolean> {
  const { jwtwallet } = jwks;
  if (!jwtwallet) return true;
  
  const { accountPublicKey, signature } = jwtwallet;
  
  // 1. Verify issuer URL contains correct account ID
  const expectedAccountId = await computeAccountId(accountPublicKey);
  const urlAccountId = extractAccountIdFromIssuer(issuer);
  
  if (expectedAccountId !== urlAccountId) {
    return false;
  }
  
  // 2. Verify signature over (keys || accountPublicKey || issuer)
  const payload = buildSignedPayload(jwks.keys, accountPublicKey, issuer);
  const publicKey = await jose.importJWK(accountPublicKey, accountPublicKey.alg as string || 'ES256');
  
  try {
    const payloadBytes = new TextEncoder().encode(payload);
    const signatureBytes = jose.base64url.decode(signature);
    
    // Verify using SubtleCrypto
    const cryptoKey = publicKey as CryptoKey;
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      cryptoKey,
      signatureBytes,
      payloadBytes
    );
    
    return valid;
  } catch {
    return false;
  }
}

/**
 * Compute account ID from public key
 */
async function computeAccountId(accountPublicKey: jose.JWK): Promise<string> {
  const canonical = canonicalize(accountPublicKey);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return jose.base64url.encode(new Uint8Array(hash)).slice(0, 20);
}

/**
 * Extract account ID from issuer URL (subdomain)
 */
function extractAccountIdFromIssuer(issuer: string): string {
  const url = new URL(issuer);
  return url.hostname.split('.')[0];
}

/**
 * Build the payload that should be signed
 */
function buildSignedPayload(
  keys: jose.JWK[],
  accountPublicKey: jose.JWK,
  issuer: string
): string {
  return canonicalize(keys) + canonicalize(accountPublicKey) + issuer;
}

/**
 * JSON Canonicalization (RFC 8785 simplified)
 */
function canonicalize(obj: unknown): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  
  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalize).join(',') + ']';
  }
  
  const keys = Object.keys(obj).sort();
  const pairs = keys.map(k => `${JSON.stringify(k)}:${canonicalize((obj as Record<string, unknown>)[k])}`);
  return '{' + pairs.join(',') + '}';
}

export type { JWTWalletJWKS, JWTWalletExtension };
