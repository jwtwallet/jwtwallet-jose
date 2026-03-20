import { describe, it, expect } from 'vitest';
import { isFreshCache } from '../src/cache.js';

describe('isFreshCache', () => {
  it('should return true for fresh cache', () => {
    const cache = {
      uat: Date.now(),
      jwks: { keys: [{ kty: 'EC' }] },
    };
    
    const result = isFreshCache(cache, 600000);
    
    expect(result).toBe(true);
  });
  
  it('should return false for stale cache', () => {
    const cache = {
      uat: Date.now() - 700000, // 11+ minutes ago
      jwks: { keys: [{ kty: 'EC' }] },
    };
    
    const result = isFreshCache(cache, 600000);
    
    expect(result).toBe(false);
  });
  
  it('should return false for empty object', () => {
    const cache = {};
    
    const result = isFreshCache(cache, 600000);
    
    expect(result).toBe(false);
  });
  
  it('should return false when uat is missing', () => {
    const cache = {
      jwks: { keys: [{ kty: 'EC' }] },
    };
    
    const result = isFreshCache(cache as any, 600000);
    
    expect(result).toBe(false);
  });
  
  it('should return false when jwks is missing', () => {
    const cache = {
      uat: Date.now(),
    };
    
    const result = isFreshCache(cache as any, 600000);
    
    expect(result).toBe(false);
  });
  
  it('should return false when jwks.keys is missing', () => {
    const cache = {
      uat: Date.now(),
      jwks: {},
    };
    
    const result = isFreshCache(cache as any, 600000);
    
    expect(result).toBe(false);
  });
});
