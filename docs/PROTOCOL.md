# JWTWallet Protocol

This document explains how the JWTWallet protocol works and why it provides trustless verification.

## The Problem

Traditional JWKS verification has a trust problem:

```
1. Client receives JWT with issuer: "https://example.com"
2. Client fetches: https://example.com/.well-known/jwks.json
3. Client verifies JWT signature against JWKS
```

**But how do you know the JWKS is legitimate?**

You're trusting that:
- DNS isn't compromised
- The server isn't compromised
- TLS certificates are valid
- No MITM attacks are happening

If any of these fail, an attacker can serve a fake JWKS and forge JWTs.

## The Solution: JWTWallet

JWTWallet solves this by embedding the issuer's identity in the URL:

```
https://<account-id>.jwtwallet.com/.well-known/jwks.json
```

The **account ID** is a cryptographic hash of the account's public key:

```
accountId = base64url(sha256(canonical(accountPublicKey))).slice(0, 20)
```

### Trust Chain

1. **Account Key**: Each issuer has an account key pair
2. **Account ID**: Derived from account public key (verifiable)
3. **JWKS Signature**: JWKS is signed by account private key
4. **Verification**: 
   - Compute account ID from public key in JWKS
   - Compare with account ID in URL
   - Verify JWKS signature

```
URL Account ID ←→ hash(Account Public Key) ←→ Signature on JWKS
```

If any part doesn't match, verification fails.

## JWKS Structure

Standard JWKS:
```json
{
  "keys": [
    { "kty": "EC", "kid": "key-1", ... }
  ]
}
```

JWTWallet JWKS:
```json
{
  "keys": [
    { "kty": "EC", "kid": "key-1", ... }
  ],
  "jwtwallet": {
    "accountPublicKey": { "kty": "EC", ... },
    "signature": "base64url-signature",
    "revoked": ["old-key-1"]
  }
}
```

## Signed Payload

The signature covers:
```
canonical(keys) + canonical(accountPublicKey) + issuer
```

Where `canonical()` is [RFC 8785 JSON Canonicalization](https://tools.ietf.org/html/rfc8785).

This ensures:
- Keys can't be modified
- Account public key can't be swapped
- Issuer URL can't be changed

## Key Revocation

Revoking a key:
```json
{
  "jwtwallet": {
    "revoked": ["compromised-key-id"]
  }
}
```

The library automatically rejects JWTs signed with revoked keys.

## Security Properties

### What JWTWallet Protects Against

✅ **Platform Compromise**: Even if jwtwallet.com is hacked, attackers can't forge JWKS for existing accounts (they don't have account private keys)

✅ **DNS Hijacking**: Fake JWKS won't pass signature verification

✅ **MITM Attacks**: Modified JWKS won't match the signature

### What JWTWallet Doesn't Protect Against

❌ **Account Key Compromise**: If the account private key is stolen, the attacker can sign new JWKS

❌ **Initial Registration**: You need to trust the first JWKS you receive (TOFU - Trust On First Use)

❌ **Signing Key Compromise**: If a signing key is stolen, the attacker can forge JWTs until the key is revoked

## Comparison

| Aspect | Traditional JWKS | JWTWallet |
|--------|-----------------|-----------|
| Trust Model | Trust the server | Trust cryptographic proof |
| Platform Compromise | Fatal | Contained |
| Key Rotation | Just update JWKS | Update and re-sign JWKS |
| Complexity | Simple | Slightly more complex |
| Revocation | No standard | Built-in |

## Adoption Path

JWTWallet is backward compatible:

1. **Standard JWKS**: If no `jwtwallet` field, behaves like normal JWKS
2. **Gradual Migration**: Add `jwtwallet` field to enable verification
3. **Full Protection**: Move to `<account-id>.jwtwallet.com` URLs
