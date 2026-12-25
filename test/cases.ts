import type { RuleTester } from 'eslint';

type RuleCases = Parameters<RuleTester['run']>[2];

const files = import.meta.glob<RuleCases>('../src/rules/*/cases.ts', {
  eager: true,
  import: 'default',
});

export const suites = Object.fromEntries(
  Object.entries(files).map(([path, cases]) => [path.split('/').at(-2)!, cases]),
);
