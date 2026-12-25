import * as parser from '@typescript-eslint/parser';
import { RuleTester, type Rule } from 'eslint';
import { expect, test } from 'vitest';
import plugin from '../src';
import { suites } from './cases';

const tester = new RuleTester({ languageOptions: { parser } });

test('every rule has a matching suite', () => {
  expect(Object.keys(suites).sort()).toEqual(Object.keys(plugin.rules).sort());
});

for (const [name, rule] of Object.entries(plugin.rules)) {
  // SAFETY: RuleTester uses the TS parser for the adapter’s extended AST.
  tester.run(name, rule as unknown as Rule.RuleModule, suites[name]);
}
