import { describe, it, expect } from 'vitest';
import { verifyTrust } from '../src/verify.js';
import {
  getFixtures,
  buildValidJwks,
  generateAccountKeyPair,
  generateSigningKeyPair,
  exportPublicJwk,
  computeAccountId,
} from './fixtures.js';

describe('verifyTrust', () => {
  it('should return true for valid JWKS with correct signature', async () => {
    const { jwks, issuer } = await getFixtures();
    
    const result = await verifyTrust(jwks, issuer);
    
    expect(result).toBe(true);
  });
  
  it('should return true for JWKS without jwtwallet extension', async () => {
    const jwks = { keys: [] };
    
    const result = await verifyTrust(jwks, 'https://example.com');
    
    expect(result).toBe(true);
  });
  
  it('should return false when account ID does not match URL', async () => {
    const { jwks } = await getFixtures();
    const wrongIssuer = 'https://wrongaccountid.jwtwallet.com';
    
    const result = await verifyTrust(jwks, wrongIssuer);
    
    expect(result).toBe(false);
  });
  
  it('should return false when signature is invalid', async () => {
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
    jwks.jwtwallet!.signature = 'invalidsignature';
    
    const result = await verifyTrust(jwks, issuer);
    
    expect(result).toBe(false);
  });
  
  it('should return false when keys are tampered', async () => {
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
    
    // Tamper with keys - add a new key
    const newSigningKeyPair = await generateSigningKeyPair();
    const newKey = await exportPublicJwk(newSigningKeyPair, 'evil-key');
    jwks.keys.push(newKey);
    
    const result = await verifyTrust(jwks, issuer);
    
    expect(result).toBe(false);
  });
  
  it('should return false when issuer is different', async () => {
    const accountKeyPair = await generateAccountKeyPair();
    const signingKeyPair = await generateSigningKeyPair();
    const accountPublicKey = await exportPublicJwk(accountKeyPair);
    const accountId = await computeAccountId(accountPublicKey);
    const originalIssuer = `https://${accountId}.jwtwallet.com`;
    const differentIssuer = `https://${accountId}.evilplatform.com`;
    
    const jwks = await buildValidJwks({
      accountKeyPair,
      signingKeyPair,
      issuer: originalIssuer,
    });
    
    // Try to verify with different issuer (same account ID but different platform)
    const result = await verifyTrust(jwks, differentIssuer);
    
    expect(result).toBe(false);
  });
});
