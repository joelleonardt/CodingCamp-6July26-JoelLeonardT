# Running Tests

## Setup

Install dependencies first:

```bash
npm install
```

## Running Tests

Execute all tests once:

```bash
npm test
```

Run tests in watch mode (re-run on file changes):

```bash
npm run test:watch
```

Run specific test file:

```bash
npx vitest run tests/validator.test.js
```

## Test Structure

- **Unit tests**: Verify specific examples and edge cases for each validation rule
- **Property-based tests (PBT)**: Use fast-check to verify universal properties across randomly generated inputs
  - Property 2: Whitespace-only names are always rejected
  - Property 3: Zero or negative amounts are always rejected

## Coverage

The validator tests cover:
- Name validation (empty, whitespace-only, valid strings)
- Amount validation (empty, zero, negative, non-numeric, positive)
- Category validation (empty, invalid, "Food", "Transport", "Fun")
- Multiple simultaneous errors
