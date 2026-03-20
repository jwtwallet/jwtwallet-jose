import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as jose from 'jose';
import { createJwtWallet, JWTWalletTrustError, JWTWalletRevokedError } from '../src/index.js';
import {
  getFixtures,
  buildValidJwks,
  generateAccountKeyPair,
  generateSigningKeyPair,
  exportPublicJwk,
  computeAccountId,
  signJwt,
} from './fixtures.js';

describe('createJwtWallet', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should verify valid JWT with valid JWKS', async () => {
    const { jwks, jwt, issuer } = await getFixtures();
    
    // Mock fetch
    global.fetch = vi.fn().mockResolvedValue({
      status: 200,
      json: () => Promise.resolve(jwks),
    });
    
    const JWKS = createJwtWallet(issuer);
    const { payload } = await jose.jwtVerify(jwt, JWKS, {
      issuer,
      audience: 'test-app',
    });
    
    expect(payload.sub).toBe('user123');
  });
  
  it('should work with JWKS without jwtwallet extension (standard jose behavior)', async () => {
    const signingKeyPair = await generateSigningKeyPair();
    const signingPublicKey = await exportPublicJwk(signingKeyPair, 'sig-1');
    
    const standardJwks = {
      keys: [signingPublicKey],
    };
    
    const jwt = await signJwt(
      { sub: 'user123', iss: 'https://example.com', aud: 'test-app' },
      signingKeyPair,
      'sig-1'
    );
    
    global.fetch = vi.fn().mockResolvedValue({
      status: 200,
      json: () => Promise.resolve(standardJwks),
    });
    
    const JWKS = createJwtWallet('https://example.com');
    const { payload } = await jose.jwtVerify(jwt, JWKS, {
      issuer: 'https://example.com',
      audience: 'test-app',
    });
    
    expect(payload.sub).toBe('user123');
  });
  
  it('should throw JWTWalletTrustError when signature is invalid', async () => {
    const accountKeyPair = await generateAccountKeyPair();
    const signingKeyPair = await generateSigningKeyPair();
    const accountPublicKey = await exportPublicJwk(accountKeyPair);
    const accountId = await computeAccountId(accountPublicKey);
    const issuer = `https://${accountId}.jwtwallet.com`;
    
    const jwks = await buildValidJwks({
      accountKeyPair,
      signingKeyPair,
      issuer,
    });
    
    // Tamper with signature
    jwks.jwtwallet!.signature = 'badsignature';
    
    global.fetch = vi.fn().mockResolvedValue({
      status: 200,
      json: () => Promise.resolve(jwks),
    });
    
    const jwt = await signJwt(
      { sub: 'user123', iss: issuer, aud: 'test-app' },
      signingKeyPair,
      'sig-1'
    );
    
    const JWKS = createJwtWallet(issuer);
    
    await expect(jose.jwtVerify(jwt, JWKS)).rejects.toThrow(JWTWalletTrustError);
  });
  
  it('should throw JWTWalletRevokedError when kid is revoked', async () => {
    const accountKeyPair = await generateAccountKeyPair();
    const signingKeyPair = await generateSigningKeyPair();
    const accountPublicKey = await exportPublicJwk(accountKeyPair);
    const accountId = await computeAccountId(accountPublicKey);
    const issuer = `https://${accountId}.jwtwallet.com`;
    
    const jwks = await buildValidJwks({
      accountKeyPair,
      signingKeyPair,
      issuer,
      signingKid: 'sig-1',
      revoked: ['sig-1'], // Revoke the key!
    });
    
    global.fetch = vi.fn().mockResolvedValue({
      status: 200,
      json: () => Promise.resolve(jwks),
    });
    
    const jwt = await signJwt(
      { sub: 'user123', iss: issuer, aud: 'test-app' },
      signingKeyPair,
      'sig-1'
    );
    
    const JWKS = createJwtWallet(issuer);
    
    await expect(jose.jwtVerify(jwt, JWKS)).rejects.toThrow(JWTWalletRevokedError);
  });
  
  it('should have coolingDown, fresh, reloading properties', async () => {
    const { jwks, issuer } = await getFixtures();
    
    global.fetch = vi.fn().mockResolvedValue({
      status: 200,
      json: () => Promise.resolve(jwks),
    });
    
    const JWKS = createJwtWallet(issuer);
    
    // Before any fetch
    expect(JWKS.fresh).toBe(false);
    expect(JWKS.coolingDown).toBe(false);
    expect(JWKS.reloading).toBe(false);
    
    // Trigger fetch
    await JWKS.reload();
    
    // After fetch
    expect(JWKS.fresh).toBe(true);
    expect(JWKS.coolingDown).toBe(true);
    expect(JWKS.reloading).toBe(false);
  });
  
  it('should return JWKS via jwks() method', async () => {
    const { jwks, issuer } = await getFixtures();
    
    global.fetch = vi.fn().mockResolvedValue({
      status: 200,
      json: () => Promise.resolve(jwks),
    });
    
    const JWKS = createJwtWallet(issuer);
    
    expect(JWKS.jwks()).toBeUndefined();
    
    await JWKS.reload();
    
    expect(JWKS.jwks()).toEqual(jwks);
  });
  
  it('should construct correct JWKS URL from issuer', async () => {
    const { jwks, issuer } = await getFixtures();
    
    global.fetch = vi.fn().mockResolvedValue({
      status: 200,
      json: () => Promise.resolve(jwks),
    });
    
    const JWKS = createJwtWallet(issuer);
    await JWKS.reload();
    
    expect(global.fetch).toHaveBeenCalledWith(
      `${issuer}/.well-known/jwks.json`,
      expect.any(Object)
    );
  });
});
