import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.{ts,mjs}'],
    // ESLint's RuleTester discovers the test runner through describe and it.
    globals: true,
    testTimeout: 30_000,
  },
});
