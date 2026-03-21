# API Reference

## createJwtWallet(issuer, options?)

Creates a JWTWallet-aware JWKS resolver that can be used with `jose.jwtVerify()`.

### Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `issuer` | `string \| URL` | The issuer URL (e.g., `https://abc123.jwtwallet.com`) |
| `options` | `JWTWalletOptions` | Optional configuration |

### Options

```typescript
interface JWTWalletOptions {
  /** Request timeout in milliseconds (default: 5000) */
  timeoutDuration?: number;
  
  /** Minimum time between JWKS refetches in milliseconds (default: 30000) */
  cooldownDuration?: number;
  
  /** Maximum cache age in milliseconds (default: 600000 / 10 minutes) */
  cacheMaxAge?: number;
  
  /** Custom headers for JWKS requests */
  headers?: HeadersInit;
  
  /** Custom fetch implementation */
  [customFetch]?: FetchImplementation;
  
  /** Pre-populated cache */
  [jwksCache]?: JWKSCacheInput;
}
```

### Returns

`JWTWalletKeySet` - A function compatible with `jose.jwtVerify()` plus additional properties:

```typescript
interface JWTWalletKeySet {
  // Call signature - used by jose.jwtVerify()
  (protectedHeader: JWSHeaderParameters, token: FlattenedJWSInput): Promise<CryptoKey | KeyObject>;
  
  /** Whether the JWKS is in cooldown period */
  coolingDown: boolean;
  
  /** Whether the cached JWKS is still fresh */
  fresh: boolean;
  
  /** Whether a JWKS fetch is in progress */
  reloading: boolean;
  
  /** Force reload the JWKS */
  reload(): Promise<void>;
  
  /** Get the current JWKS (if loaded) */
  jwks(): JWTWalletJWKS | undefined;
}
```

### Example

```typescript
import { createJwtWallet, jwksCache } from '@jwtwallet/jose';
import { jwtVerify } from 'jose';

// Basic usage
const jwks = createJwtWallet('https://abc123.jwtwallet.com');

// With options
const jwks = createJwtWallet('https://abc123.jwtwallet.com', {
  timeoutDuration: 10000,
  cacheMaxAge: 300000,
  headers: {
    'User-Agent': 'MyApp/1.0',
  },
});

// Verify a JWT
const { payload, protectedHeader } = await jwtVerify(token, jwks, {
  issuer: 'https://abc123.jwtwallet.com',
  audience: 'my-app',
});
```

---

## Caching

### Using Pre-populated Cache

```typescript
import { createJwtWallet, jwksCache } from '@jwtwallet/jose';

// Load cache from storage
const cache = JSON.parse(localStorage.getItem('jwks-cache') || '{}');

const jwks = createJwtWallet('https://abc123.jwtwallet.com', {
  [jwksCache]: cache,
});

// Later, save the cache
localStorage.setItem('jwks-cache', JSON.stringify(jwks.jwks()));
```

### Cache Structure

```typescript
interface ExportedJWKSCache {
  /** The JWKS data */
  jwks: JWTWalletJWKS;
  /** Unix timestamp when cache was updated */
  uat: number;
}
```

---

## Utility Functions

### computeAccountId(accountPublicKey)

Compute the account ID from an account public key.

```typescript
import { computeAccountId } from '@jwtwallet/jose';

const accountId = await computeAccountId({
  kty: 'EC',
  crv: 'P-256',
  x: '...',
  y: '...',
});
// Returns: "abc123def456ghi7" (20 chars)
```

### extractAccountIdFromIssuer(issuer)

Extract the account ID from an issuer URL.

```typescript
import { extractAccountIdFromIssuer } from '@jwtwallet/jose';

const accountId = extractAccountIdFromIssuer('https://abc123.jwtwallet.com');
// Returns: "abc123"
```

### buildSignedPayload(keys, accountPublicKey, issuer)

Build the payload that should be signed for JWKS verification.

```typescript
import { buildSignedPayload } from '@jwtwallet/jose';

const payload = buildSignedPayload(jwks.keys, accountPublicKey, issuer);
// Returns: canonical(keys) + canonical(accountPublicKey) + issuer
```

---

## Error Classes

### JWTWalletError

Base error class for all JWTWallet errors.

```typescript
import { JWTWalletError } from '@jwtwallet/jose';

try {
  await jwtVerify(token, jwks);
} catch (err) {
  if (err instanceof JWTWalletError) {
    console.error('JWTWallet error:', err.message);
  }
}
```

### JWTWalletTrustError

Thrown when JWKS trust verification fails (account ID doesn't match public key hash, or signature is invalid).

```typescript
import { JWTWalletTrustError } from '@jwtwallet/jose';

if (err instanceof JWTWalletTrustError) {
  console.error('JWKS trust verification failed - possible attack!');
}
```

### JWTWalletRevokedError

Thrown when attempting to use a revoked key.

```typescript
import { JWTWalletRevokedError } from '@jwtwallet/jose';

if (err instanceof JWTWalletRevokedError) {
  console.error('Key has been revoked:', err.kid);
}
```

---

## Types

### JWTWalletJWKS

Extended JWKS with JWTWallet metadata.

```typescript
interface JWTWalletJWKS {
  keys: JWK[];
  jwtwallet?: {
    accountPublicKey: JWK;
    signature: string;
    revoked?: string[];
  };
}
```

### Symbols

```typescript
import { customFetch, jwksCache } from '@jwtwallet/jose';

// Use symbols for special options
const jwks = createJwtWallet(issuer, {
  [customFetch]: myFetchImpl,
  [jwksCache]: myCacheData,
});
```
