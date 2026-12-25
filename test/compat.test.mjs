import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Linter } from 'eslint';
import { test } from 'vitest';
import { suites } from './cases';
import * as parser from '@typescript-eslint/parser';
import upstream from 'eslint-plugin-hono';
import plugin from 'oxlint-plugin-hono';
import * as presets from 'oxlint-plugin-hono/oxlint';
import { candidate, config, lint, reference, workspace } from './oxlint.mjs';

const ids = Object.keys(upstream.rules);
test('public rules, schemas, defaults and presets match the pinned release', () => {
  assert.equal(ids.length, 17);
  assert.deepEqual(Object.keys(plugin.rules), ids);
  assert.deepEqual(Object.keys(plugin.configs), Object.keys(upstream.configs));
  for (const [key, preset] of Object.entries(upstream.configs)) {
    assert.equal(plugin.configs[key].name, preset.name);
    assert.equal(plugin.configs[key].plugins.hono, plugin);
    assert.deepEqual(plugin.configs[key].rules, preset.rules);
    assert.deepEqual(presets[key].rules, preset.rules);
  }
  for (const id of ids) {
    const rule = plugin.rules[id];
    assert.equal(typeof rule.create, 'function');
    assert.equal(typeof rule.createOnce, 'function');
    for (const key of ['meta', 'defaultOptions', 'name']) {
      assert.deepEqual(rule[key], upstream.rules[id][key], id);
    }
  }
});

const cases = [];
for (const name of ids) {
  const { valid, invalid } = suites[name];
  for (const entry of [...valid, ...invalid]) {
    const { code, options = [], errors } = typeof entry === 'string' ? { code: entry } : entry;
    cases.push({ code, invalid: !!errors, rules: { [`hono/${name}`]: ['error', ...options] } });
  }
}

const routes = `const app = new Hono({strict: false});
app.get('/u/:name/', h);
app.all('/u', h);
app.get('/u/:value?', h);
app.on(['GET','ALL'], ['/u', '/m'], h);
app.get('/m', h);
const api = app.basePath('/api');
api.get('/a', h);
app.route('/copy', api);
app.get('/copy/api/a', h);
const child = new Hono();
child.get('/p', h);
child.get('/p', h);
app.route('/sub', child);
app.route('/sub', child);`;
const handlers = `const h = (c) => {
  if (c.req.param('x')) return 1;
  return 0;
};
app.get('/foo', wrap(h));
{ const h = c => c.text('ok'); app.get('/foo', h); }
app.get('/bar', (c) => { c.json({}); process.env.KEY; });`;
const combined = [
  ...cases.map((c) => c.code),
  routes,
  handlers,
  'const app = new Hono(); app.use(logger);',
  '',
];
for (const preset of ['recommended', 'all']) {
  for (const code of combined) {
    cases.push({ code, rules: upstream.configs[preset].rules });
  }
}
for (const max of [1, 10, 1]) {
  cases.push({
    code: handlers,
    rules: {
      'hono/max-return': ['error', { max }],
      'hono/max-lines-in-handler': ['warn', { max }],
    },
  });
}

const linter = new Linter();
function verify(hono, code, rules) {
  const options = { plugins: { hono }, languageOptions: { parser }, rules };
  const messages = linter.verify(code, options);
  for (const message of messages) assert.match(message.ruleId ?? '', /^hono\//, message.message);
  return {
    messages,
    fixed: messages.some((m) => m.fix) ? linter.verifyAndFix(code, options) : null,
  };
}

function aliased(hono) {
  return linter.verify("const app = new Hono(); app.get('/a', h).get('/b', h);", {
    plugins: { hono, alias: hono },
    rules: {
      'hono/max-chain': ['warn', { max: 1 }],
      'alias/max-chain': ['error', { max: 2 }],
      'hono/hono-instance-name': 'warn',
      'alias/hono-instance-name': 'error',
    },
  });
}
test('ESLint aliases have independent rule state', () => {
  assert.deepEqual(aliased(plugin), aliased(upstream));
});

test('ESLint rejects invalid options for every rule', () => {
  for (const id of ids) {
    const option = upstream.rules[id].meta.schema.length ? { unexpected: true } : {};
    for (const hono of [upstream, plugin]) {
      assert.throws(() => verify(hono, '', { [`hono/${id}`]: ['error', option] }), /Key "rules"/);
    }
  }
});

test(`ESLint diagnostics and fixes match in ${cases.length} cases`, () => {
  for (const [i, { code, rules }] of cases.entries()) {
    const expected = verify(upstream, code, rules);
    assert.deepEqual(verify(plugin, code, rules), expected, `ESLint case ${i}: ${code}`);
  }
});

// Oxlint alone rejects await in one non-async upstream fixture.
function oxlintInput(code) {
  return code.includes('await next()')
    ? code.replace('function handler(c, next) {', 'async function handler(c, next) {')
    : code;
}

function replay(specifier) {
  const groups = new Map();
  for (const [i, { rules }] of cases.entries()) {
    const key = JSON.stringify(rules);
    if (!groups.has(key)) groups.set(key, { files: [], rules });
    groups.get(key).files.push(`case-${i}.ts`);
  }
  return workspace((cwd) => {
    config(cwd, specifier, { overrides: [...groups.values()] });
    const paths = cases.map(({ code }, i) => {
      const path = join(cwd, `case-${i}.ts`);
      writeFileSync(path, oxlintInput(code));
      return path;
    });
    const check = (fix) =>
      lint(cwd, cases.length, fix)
        .map((d) => JSON.stringify(d))
        .sort();
    const diagnostics = check(false);
    for (const id of ids) {
      assert.ok(
        diagnostics.some((line) => line.includes(`hono(${id})`)),
        `No Oxlint findings for ${id}`,
      );
    }
    const flagged = new Set(diagnostics.map((line) => JSON.parse(line).filename));
    const differences = cases.flatMap(({ invalid }, i) =>
      invalid !== undefined && invalid !== flagged.has(`case-${i}.ts`) ? [i] : [],
    );
    assert.deepEqual(differences, [], 'Oxlint vs RuleTester classification');
    const remaining = check(true);
    const fixed = paths.map((path) => readFileSync(path, 'utf8'));
    assert.ok(fixed.some((code, i) => code !== oxlintInput(cases[i].code)));
    return { diagnostics, remaining, fixed };
  });
}
test(`Oxlint diagnostics and fixes match in ${cases.length} cases`, () => {
  assert.equal(cases.filter(({ code }) => code !== oxlintInput(code)).length, 3);
  const expected = replay(reference);
  assert.deepEqual(replay(candidate), expected);
});
