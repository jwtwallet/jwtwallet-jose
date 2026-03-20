import * as jose from 'jose';
import canonicalize from 'canonicalize';

// ============ KEY PAIRS ============

// Account key pair (ES256) - used to sign JWKS
export async function generateAccountKeyPair() {
  return await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
}

// Signing key pair (ES256) - used to sign JWTs
export async function generateSigningKeyPair() {
  return await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
}

// ============ JWK CONVERSION ============

export async function exportPublicJwk(keyPair: CryptoKeyPair, kid?: string): Promise<jose.JWK> {
  const jwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const result: jose.JWK = {
    kty: jwk.kty,
    crv: jwk.crv,
    x: jwk.x,
    y: jwk.y,
  };
  if (kid) result.kid = kid;
  return result;
}

export async function exportSigningPublicJwk(keyPair: CryptoKeyPair, kid: string): Promise<jose.JWK> {
  const jwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  return {
    kty: jwk.kty,
    crv: jwk.crv,
    x: jwk.x,
    y: jwk.y,
    kid,
    alg: 'ES256',
    use: 'sig',
  };
}

// ============ ACCOUNT ID ============

export async function computeAccountId(accountPublicKey: jose.JWK): Promise<string> {
  const canonical = canonicalize(accountPublicKey)!;
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canonical)
  );
  return jose.base64url.encode(new Uint8Array(hash)).slice(0, 20).toLowerCase();
}

// ============ JWKS SIGNING ============

export async function signJwks(
  keys: jose.JWK[],
  accountPublicKey: jose.JWK,
  accountPrivateKey: CryptoKey,
  issuer: string
): Promise<string> {
  const payload = canonicalize(keys)! + canonicalize(accountPublicKey)! + issuer;
  const payloadBytes = new TextEncoder().encode(payload);
  
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    accountPrivateKey,
    payloadBytes
  );
  
  return jose.base64url.encode(new Uint8Array(signature));
}

// ============ FULL JWKS BUILDER ============

export interface BuildJwksOptions {
  accountKeyPair: CryptoKeyPair;
  signingKeyPair: CryptoKeyPair;
  issuer: string;
  signingKid?: string;
  revoked?: string[];
}

export async function buildValidJwks(options: BuildJwksOptions) {
  const { accountKeyPair, signingKeyPair, issuer, signingKid = 'sig-1', revoked = [] } = options;
  
  // Account public key - minimal, no extra fields
  const accountPublicKey = await exportPublicJwk(accountKeyPair);
  
  // Signing public key - full JWK with alg, use, kid
  const signingPublicKey = await exportSigningPublicJwk(signingKeyPair, signingKid);
  
  const keys = [signingPublicKey];
  const signature = await signJwks(keys, accountPublicKey, accountKeyPair.privateKey, issuer);
  
  return {
    keys,
    jwtwallet: {
      version: 1,
      accountPublicKey,
      signature,
      revoked,
    },
  };
}

// ============ JWT BUILDER ============

export async function signJwt(
  payload: jose.JWTPayload,
  signingKeyPair: CryptoKeyPair,
  kid: string
): Promise<string> {
  const privateKey = await jose.importJWK(
    await crypto.subtle.exportKey('jwk', signingKeyPair.privateKey),
    'ES256'
  );
  
  return await new jose.SignJWT(payload)
    .setProtectedHeader({ alg: 'ES256', kid })
    .sign(privateKey);
}

// ============ PRE-BUILT FIXTURES ============

let _fixtures: {
  accountKeyPair: CryptoKeyPair;
  signingKeyPair: CryptoKeyPair;
  accountId: string;
  issuer: string;
  jwks: Awaited<ReturnType<typeof buildValidJwks>>;
  jwt: string;
} | null = null;

export async function getFixtures() {
  if (_fixtures) return _fixtures;
  
  const accountKeyPair = await generateAccountKeyPair();
  const signingKeyPair = await generateSigningKeyPair();
  
  // Must compute accountId from the exact same accountPublicKey that will be in JWKS
  const accountPublicKey = await exportPublicJwk(accountKeyPair);
  const accountId = await computeAccountId(accountPublicKey);
  const issuer = `https://${accountId}.jwtwallet.com`;
  
  const jwks = await buildValidJwks({
    accountKeyPair,
    signingKeyPair,
    issuer,
    signingKid: 'sig-1',
  });
  
  const jwt = await signJwt(
    { sub: 'user123', iss: issuer, aud: 'test-app' },
    signingKeyPair,
    'sig-1'
  );
  
  _fixtures = {
    accountKeyPair,
    signingKeyPair,
    accountId,
    issuer,
    jwks,
    jwt,
  };
  
  return _fixtures;
}
