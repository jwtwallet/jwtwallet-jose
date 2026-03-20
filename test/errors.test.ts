import { describe, it, expect } from 'vitest';
import {
  JWTWalletError,
  JWTWalletTrustError,
  JWTWalletRevokedError,
} from '../src/errors.js';

describe('JWTWalletError', () => {
  it('should have correct name and message', () => {
    const error = new JWTWalletError('test message');
    
    expect(error.name).toBe('JWTWalletError');
    expect(error.message).toBe('test message');
    expect(error).toBeInstanceOf(Error);
  });
});

describe('JWTWalletTrustError', () => {
  it('should have correct name and message', () => {
    const error = new JWTWalletTrustError('trust failed');
    
    expect(error.name).toBe('JWTWalletTrustError');
    expect(error.message).toBe('trust failed');
    expect(error).toBeInstanceOf(JWTWalletError);
    expect(error).toBeInstanceOf(Error);
  });
});

describe('JWTWalletRevokedError', () => {
  it('should have correct name and message with kid', () => {
    const error = new JWTWalletRevokedError('sig-1');
    
    expect(error.name).toBe('JWTWalletRevokedError');
    expect(error.message).toBe('Key "sig-1" has been revoked');
    expect(error).toBeInstanceOf(JWTWalletError);
    expect(error).toBeInstanceOf(Error);
  });
});
