# AGENTS.md - AI Agent Guidelines

This file provides context for AI agents (GitHub Copilot, Claude, etc.) working on this codebase.

## Project Overview

**@jwtwallet/jose** is a TypeScript library for client-side JWTWallet protocol verification. It provides trustless JWKS (JSON Web Key Set) verification using cryptographic proofs.

### Key Concepts

- **JWTWallet Protocol**: A trustless JWKS verification system where the issuer's public key is embedded in the URL (as account ID)
- **Account ID**: `base64url(sha256(canonical(accountPublicKey))).slice(0, 20)` - derived from the account's public key
- **Trust Chain**: JWKS is signed by the account key, and the account ID in the URL must match the key hash

## Architecture

```
src/
├── index.ts      # Public API exports
├── remote.ts     # RemoteJWTWalletSet - fetches and caches JWKS
├── verify.ts     # Trust chain verification logic
├── cache.ts      # Cache validation helpers
├── utils.ts      # Cryptographic utilities (computeAccountId, etc.)
├── errors.ts     # Custom error classes
└── types.ts      # TypeScript type definitions
```

## Code Style

### TypeScript Strict Mode
- **No `any`** - use `unknown` for uncertain types
- **No `!` assertions** - use proper type guards instead
- **Explicit error handling** - catch blocks use `: unknown`
- **Nullish coalescing** - prefer `??` over `||`

### ESLint Rules
We use `typescript-eslint` strict type-checked config. Key rules:
- `@typescript-eslint/no-non-null-assertion` - disabled
- `@typescript-eslint/no-unnecessary-condition` - enabled
- `@typescript-eslint/use-unknown-in-catch-callback-variable` - enabled

### Formatting
Prettier with: single quotes, semicolons, trailing commas (es5), 100 char width.

## Dependencies

- **jose** - JOSE (JWT/JWK/JWS) implementation
- **canonicalize** - JSON Canonicalization Scheme (RFC 8785)

Both are critical for the protocol - changes should be carefully reviewed.

## Testing

```bash
yarn test        # Run tests (Vitest)
yarn test:watch  # Watch mode
```

Tests are in `test/` directory. When adding features:
1. Add unit tests for new functions
2. Add integration tests for API changes
3. Test error cases explicitly

## Common Tasks

### Adding a new utility function
1. Add to `src/utils.ts`
2. Export from `src/index.ts` if public
3. Add tests in `test/utils.test.ts`

### Modifying JWKS verification
1. Changes in `src/verify.ts` or `src/remote.ts`
2. Ensure backward compatibility
3. Update tests to cover edge cases

### Updating dependencies
1. Use `yarn add` (not npm)
2. Run full test suite
3. Check for breaking changes in changelogs

## Release Process

Releases are automated via semantic-release on merge to `master`:
- `feat:` commits → minor version
- `fix:` commits → patch version
- `feat!:` or `BREAKING CHANGE:` → major version

## Security Considerations

This is a security-critical library. When reviewing:
- Validate all cryptographic operations
- Check for timing attacks in comparisons
- Ensure proper error handling (no info leaks)
- Verify cache invalidation logic
