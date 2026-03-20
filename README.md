# jwtwallet-jose

JWTWallet Protocol extension for [jose](https://github.com/panva/jose).

## Installation

```bash
npm install jwtwallet-jose jose
```

## Usage

```typescript
import * as jose from 'jose';
import { createJwtWallet } from 'jwtwallet-jose';

const JWKS = createJwtWallet('https://abc123.jwtwallet.com');

const { payload } = await jose.jwtVerify(token, JWKS, {
  issuer: 'https://abc123.jwtwallet.com',
  audience: 'my-app'
});
```

## What it does

Drop-in replacement for `jose.createRemoteJWKSet()` with additional trust verification:

1. Fetches JWKS from `{issuer}/.well-known/jwks.json`
2. If `jwtwallet` extension present:
   - Verifies URL account ID matches embedded public key hash
   - Verifies JWKS signature
   - Checks key revocation list
3. Returns key set compatible with `jose.jwtVerify()`

## Protocol

See [JWTWallet Protocol Specification](https://github.com/jwtwallet/protocol).

## License

MIT
