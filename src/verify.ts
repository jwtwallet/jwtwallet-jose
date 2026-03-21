import * as jose from 'jose';
import type { JWTWalletJWKS } from './types.js';
import { computeAccountId, extractAccountIdFromIssuer, buildSignedPayload } from './utils.js';

/**
 * Verify the JWTWallet trust chain
 * 
 * 1. Verify URL account ID matches public key hash
 * 2. Verify signature over (keys || accountPublicKey || issuer)
 */
export async function verifyTrust(jwks: JWTWalletJWKS, issuer: string): Promise<boolean> {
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
      new Uint8Array(signatureBytes),
      new Uint8Array(payloadBytes)
    );

    return valid;
  } catch {
    return false;
  }
}
