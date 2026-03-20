import { describe, it, expect } from 'vitest';
import * as jose from 'jose';
import {
  computeAccountId,
  extractAccountIdFromIssuer,
  buildSignedPayload,
} from '../src/utils.js';
import canonicalize from 'canonicalize';
import { getFixtures, exportPublicJwk, generateAccountKeyPair } from './fixtures.js';

describe('computeAccountId', () => {
  it('should produce consistent hash for same key', async () => {
    const { accountKeyPair } = await getFixtures();
    const pubKey = await exportPublicJwk(accountKeyPair);
    
    const id1 = await computeAccountId(pubKey);
    const id2 = await computeAccountId(pubKey);
    
    expect(id1).toBe(id2);
  });
  
  it('should produce different hash for different keys', async () => {
    const keyPair1 = await generateAccountKeyPair();
    const keyPair2 = await generateAccountKeyPair();
    
    const pubKey1 = await exportPublicJwk(keyPair1);
    const pubKey2 = await exportPublicJwk(keyPair2);
    
    const id1 = await computeAccountId(pubKey1);
    const id2 = await computeAccountId(pubKey2);
    
    expect(id1).not.toBe(id2);
  });
  
  it('should return 20 character base64url string', async () => {
    const { accountKeyPair } = await getFixtures();
    const pubKey = await exportPublicJwk(accountKeyPair);
    
    const id = await computeAccountId(pubKey);
    
    expect(id).toHaveLength(20);
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe('extractAccountIdFromIssuer', () => {
  it('should extract subdomain from URL', () => {
    expect(extractAccountIdFromIssuer('https://abc123.jwtwallet.com')).toBe('abc123');
    expect(extractAccountIdFromIssuer('https://xyz789.example.com')).toBe('xyz789');
  });
  
  it('should handle URLs with paths', () => {
    expect(extractAccountIdFromIssuer('https://abc123.jwtwallet.com/some/path')).toBe('abc123');
  });
  
  it('should handle URLs with ports', () => {
    expect(extractAccountIdFromIssuer('https://abc123.jwtwallet.com:8443')).toBe('abc123');
  });
});

describe('buildSignedPayload', () => {
  it('should concatenate canonicalized keys, accountPublicKey, and issuer', async () => {
    const { jwks, issuer } = await getFixtures();
    const { keys, jwtwallet } = jwks;
    
    const payload = buildSignedPayload(keys, jwtwallet!.accountPublicKey, issuer);
    
    const expected = canonicalize(keys)! + canonicalize(jwtwallet!.accountPublicKey)! + issuer;
    expect(payload).toBe(expected);
  });
  
  it('should produce consistent output', async () => {
    const { jwks, issuer } = await getFixtures();
    const { keys, jwtwallet } = jwks;
    
    const payload1 = buildSignedPayload(keys, jwtwallet!.accountPublicKey, issuer);
    const payload2 = buildSignedPayload(keys, jwtwallet!.accountPublicKey, issuer);
    
    expect(payload1).toBe(payload2);
  });
});
