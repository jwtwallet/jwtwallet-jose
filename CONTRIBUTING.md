# Contributing to @jwtwallet/jose

Thank you for your interest in contributing! This document provides guidelines and instructions for contributing.

## Code of Conduct

By participating in this project, you agree to maintain a respectful and inclusive environment.

## Getting Started

### Prerequisites

- Node.js 18+
- Yarn (corepack enabled)

### Setup

```bash
git clone https://github.com/jwtwallet/jwtwallet-jose.git
cd jwtwallet-jose
corepack enable
yarn install
```

### Development Commands

```bash
yarn build      # Compile TypeScript
yarn test       # Run tests
yarn lint       # Check code style
yarn lint:fix   # Fix code style issues
yarn format     # Format code with Prettier
```

## Coding Standards

### TypeScript

- Strict mode enabled
- No `any` types (use `unknown` for uncertain types)
- No non-null assertions (`!`) - use proper type guards
- Prefer `??` over `||` for nullish coalescing

### ESLint

We use ESLint with `typescript-eslint` strict type-checked rules. Run `yarn lint` before committing.

Key rules:
- No unused variables (prefix with `_` if intentional)
- Explicit return types on exported functions
- No floating promises

### Prettier

Code formatting is enforced via Prettier. Configuration in `.prettierrc`:

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "es5",
  "printWidth": 100
}
```

## Making Changes

### Branch Naming

- `feat/description` - New features
- `fix/description` - Bug fixes
- `chore/description` - Maintenance tasks
- `docs/description` - Documentation updates

### Commit Messages

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]
```

Types:
- `feat` - New feature (triggers minor release)
- `fix` - Bug fix (triggers patch release)
- `docs` - Documentation only
- `chore` - Maintenance (no release)
- `refactor` - Code change that doesn't add feature or fix bug
- `test` - Adding or updating tests

Examples:
```
feat: add key rotation support
fix: handle empty JWKS response
docs: update API documentation
chore: update dependencies
```

### Pull Request Process

1. **Fork** the repository
2. **Create** a feature branch from `master`
3. **Make** your changes
4. **Ensure** all tests pass: `yarn test`
5. **Ensure** linting passes: `yarn lint`
6. **Commit** with conventional commit messages
7. **Push** to your fork
8. **Open** a Pull Request

### PR Requirements

- [ ] Tests pass
- [ ] Lint passes
- [ ] Conventional commit messages
- [ ] Updated documentation (if applicable)
- [ ] No breaking changes (or clearly documented)

## Testing

Write tests for new features and bug fixes:

```bash
yarn test           # Run all tests
yarn test:watch     # Watch mode
```

Tests use [Vitest](https://vitest.dev/). Place test files in `test/` directory with `.test.ts` extension.

## Releases

Releases are automated via [semantic-release](https://semantic-release.gitbook.io/). Merging to `master` automatically:

1. Analyzes commits since last release
2. Determines version bump (major/minor/patch)
3. Generates changelog
4. Publishes to npm with provenance
5. Creates GitHub release

## Questions?

- Open an [issue](https://github.com/jwtwallet/jwtwallet-jose/issues) for bugs or feature requests
- Check existing issues before creating new ones

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
