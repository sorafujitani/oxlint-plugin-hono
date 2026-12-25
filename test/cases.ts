import type { RuleTester } from 'oxlint/plugins-dev';

const files = import.meta.glob<RuleTester.TestCases>('../src/rules/*/cases.ts', {
  eager: true,
  import: 'default',
});

export const suites: Record<string, RuleTester.TestCases> = Object.fromEntries(
  Object.entries(files).map(([path, cases]) => [path.split('/').at(-2)!, cases]),
);
