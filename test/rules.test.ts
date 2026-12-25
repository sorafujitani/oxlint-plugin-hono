import { RuleTester } from 'oxlint/plugins-dev';
import { describe, expect, it, test } from 'vitest';
import plugin from '../src';
import { suites } from './cases';

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester({ languageOptions: { parserOptions: { lang: 'ts' } } });

test('every rule has a matching suite', () => {
  expect(Object.keys(suites).sort()).toEqual(Object.keys(plugin.rules).sort());
});

for (const [name, rule] of Object.entries(plugin.rules)) {
  tester.run(name, rule, suites[name]);
}
