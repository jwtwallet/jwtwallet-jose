import * as jose from 'jose';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const canonicalize = require('canonicalize') as (input: unknown) => string | undefined;

/**
 * Compute account ID from public key
 * accountId = base64url(sha256(canonical(accountPublicKey))).slice(0, 20).toLowerCase()
 *
 * Note: lowercase because URL hostnames are case-insensitive
 */
export async function computeAccountId(accountPublicKey: jose.JWK): Promise<string> {
  const canonical = canonicalize(accountPublicKey);
  if (!canonical) {
    throw new Error('Failed to canonicalize account public key');
  }
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return jose.base64url.encode(new Uint8Array(hash)).slice(0, 20).toLowerCase();
}

/**
 * Extract account ID from issuer URL (subdomain)
 */
export function extractAccountIdFromIssuer(issuer: string): string {
  const url = new URL(issuer);
  return url.hostname.split('.')[0];
}

/**
 * Build the payload that should be signed
 * payload = canonical(keys) || canonical(accountPublicKey) || issuer
 */
export function buildSignedPayload(
  keys: jose.JWK[],
  accountPublicKey: jose.JWK,
  issuer: string
): string {
  const canonicalKeys = canonicalize(keys);
  const canonicalPubKey = canonicalize(accountPublicKey);
  if (!canonicalKeys || !canonicalPubKey) {
    throw new Error('Failed to canonicalize keys or account public key');
  }
  return canonicalKeys + canonicalPubKey + issuer;
}
