# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 2.x     | :white_check_mark: |
| 1.x     | :x:                |
| < 1.0   | :x:                |

## Reporting a Vulnerability

We take security vulnerabilities seriously. If you discover a security issue, please report it responsibly.

### How to Report

**Please do NOT report security vulnerabilities through public GitHub issues.**

Instead, report them via one of the following methods:

1. **Email:** security@jwtwallet.com
2. **GitHub Private Vulnerability Reporting:** [Report a vulnerability](https://github.com/jwtwallet/jwtwallet-jose/security/advisories/new)

### What to Include

- Type of vulnerability (e.g., XSS, injection, authentication bypass)
- Steps to reproduce the issue
- Affected versions
- Any potential mitigations you've identified

### Response Timeline

- **Initial Response:** Within 48 hours
- **Status Update:** Within 7 days
- **Resolution Target:** Within 90 days (depending on severity)

### Disclosure Policy

- We follow [coordinated vulnerability disclosure](https://cheatsheetseries.owasp.org/cheatsheets/Vulnerability_Disclosure_Cheat_Sheet.html)
- We will credit reporters in our security advisories (unless anonymity is requested)
- We ask that you do not publicly disclose the issue until we have addressed it

## Security Best Practices

When using this library:

- Keep dependencies up to date
- Use the latest stable version
- Follow JWT best practices (short expiry, audience validation, etc.)
- Validate all inputs before processing

## Security Updates

Security updates will be released as patch versions and announced via:

- GitHub Security Advisories
- npm package updates
