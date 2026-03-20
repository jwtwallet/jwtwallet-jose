# jwtwallet

JWTWallet Protocol client for JavaScript/TypeScript.

Trustless JWKS verification - verify that your JWKS hasn't been tampered with, even if you don't trust the hosting platform.

## Installation

```bash
npm install jwtwallet
```

## Usage

```typescript
import * as jose from 'jose';
import { createJwtWallet } from 'jwtwallet';

// Create a JWTWallet-aware key set
const JWKS = createJwtWallet('https://abc123.jwtwallet.com');

// Use with jose (drop-in compatible)
const { payload } = await jose.jwtVerify(token, JWKS, {
  issuer: 'https://abc123.jwtwallet.com',
  audience: 'my-app'
});
```

## What it does

1. Fetches JWKS from `{issuer}/.well-known/jwks.json`
2. If `jwtwallet` extension is present:
   - Verifies account ID in URL matches the embedded public key
   - Verifies signature over the keys
   - Checks revocation list
3. Returns keys for JWT verification

If any trust verification fails, throws an error.

## Protocol

See [JWTWallet Protocol Specification](https://github.com/jwtwallet/protocol) for details.

## License

MIT
