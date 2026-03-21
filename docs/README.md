# @jwtwallet/jose

> Trustless JWKS verification for the JWTWallet protocol

## Installation

```bash
npm install @jwtwallet/jose
# or
yarn add @jwtwallet/jose
```

## Quick Start

```typescript
import { createJwtWallet } from '@jwtwallet/jose';
import { jwtVerify } from 'jose';

// Create a JWTWallet-aware key resolver
const jwks = createJwtWallet('https://abc123def456.jwtwallet.com');

// Verify JWTs with automatic JWKS fetching and trust verification
const { payload } = await jwtVerify(token, jwks, {
  issuer: 'https://abc123def456.jwtwallet.com',
});
```

## What is JWTWallet?

JWTWallet is a trustless JWKS verification protocol. Instead of blindly trusting any JWKS endpoint, JWTWallet embeds the issuer's identity in the URL itself:

```
https://<account-id>.jwtwallet.com/.well-known/jwks.json
        ^^^^^^^^^^^
        This is derived from the account's public key!
```

The account ID is computed as:
```
accountId = base64url(sha256(canonical(accountPublicKey))).slice(0, 20)
```

This means:
- You can verify the JWKS came from the claimed account
- No need to trust the jwtwallet.com platform
- Even if the platform is compromised, attackers can't forge JWKS for existing accounts

## API Reference

See [API Documentation](./docs/API.md) for detailed API reference.

## Features

- ✅ Drop-in compatible with `jose` library
- ✅ Automatic JWKS caching with configurable TTL
- ✅ Trust chain verification (account ID ↔ public key)
- ✅ Key revocation support
- ✅ TypeScript strict mode
- ✅ Zero runtime dependencies (except `jose` and `canonicalize`)

## Requirements

- Node.js 18+
- ESM only (no CommonJS)

## License

MIT
