import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'vitest';
import { checkCases } from './generated-cases.mjs';
import { config, lint, workspace } from './oxlint.mjs';

const rule = 'param-name-mismatch';
const imports = "import { defineHandler, composeHandlers } from 'hono/handler';";

// Specify the permitted names directly, without parsing paths with the plugin.
const routes = [
  ["app.get('/a/:id', H)", '/a/:id', ['id']],
  ["app.post('/b/:slug', H)", '/b/:slug', ['slug']],
  ["app.basePath('/org/:org').get('/c/:id', H)", '/org/:org/c/:id', ['org', 'id']],
  ["app.on('GET', ['/d/:id', '/e/:slug'], H)", '/d/:id, /e/:slug', ['id', 'slug']],
  ["app.get('/plain', H)", '/plain', []],
  ["app.on('GET', ['/f/:slug', dynamic], H)", null, []],
];

test('wrapping a handler preserves its reads and excludes validation callbacks', () => {
  const cases = [];
  for (const name of ['id', 'slug', 'org', 'missing']) {
    const fn = `ctx => ctx.text(ctx.req.param('${name}'))`;
    for (const handler of [
      fn,
      `defineHandler(${fn})`,
      `defineHandler({ param: v => v.req.param('validator') })(${fn})`,
      `composeHandlers(validator('param', v => v.req.param('validator')), ${fn})`,
      `composeHandlers(auth, defineHandler(${fn}) as Handler)`,
    ]) {
      for (const [call, path, names] of routes) {
        cases.push({
          code: `${imports}\n${call.replace('H', handler)};`,
          count: Number(path !== null && !names.includes(name)),
        });
      }
    }
  }
  assert.equal(cases.length, 120);
  checkCases(rule, cases);
});

const reads = [['id', 'slug'], ['org'], ['validator']];
const handlers = [
  ['alias', [0]],
  ['second', [1]],
  ['composeHandlers(alias, second)', [0, 1]],
  ["composeHandlers(validator('param', validate), first, alias)", [0]],
];
const setup = `${imports}
const validate = c => c.req.param('validator');
const first = defineHandler({ query: validate })(c => c.json([c.req.param('id'), c.req.param('slug')]));
const alias = first as Handler;
const second = defineHandler(c => c.text(c.req.param('org')));`;

// The oracle keeps one entry per registration, handler and read, including duplicates
// across registrations. The same function used twice within one call counts once.
function registrations() {
  const choices = [];
  for (const [call, path, names] of routes) {
    for (const [expression, ids] of handlers) {
      const reports = [];
      for (const id of ids) {
        for (const [index, name] of reads[id].entries()) {
          if (path === null || names.includes(name)) continue;
          const message = `Parameter '${name}' is not defined in the route path '${path}'. Expected one of: ${names.join(', ') || '(none)'}`;
          reports.push({ id, index, label: `${setup.indexOf(`'${name}'`)} ${message}` });
        }
      }
      choices.push({ code: call.replace('H', expression) + ';', reports });
    }
  }
  return choices;
}

test('every pair of registrations reports exactly the offending reads for each path', () => {
  const choices = registrations();
  const cases = choices.flatMap((a) =>
    choices.map((b) => ({
      code: [setup, a.code, b.code].join('\n'),
      reports: [a.reports, b.reports],
    })),
  );

  // Set HONO_LEAN to the Lean executable to cross-check the same cases with #eval.
  const vectors =
    process.env.HONO_LEAN &&
    JSON.parse(
      execFileSync(process.env.HONO_LEAN, ['test/lean/param-name-mismatch.lean'], {
        encoding: 'utf8',
      })
        .split('\n')
        .find((line) => line.startsWith('vectors='))
        .slice('vectors='.length),
    );
  if (vectors) assert.equal(vectors.length, cases.length);

  workspace((cwd) => {
    config(cwd, { rules: { ['hono/' + rule]: 'error' } });
    const actual = cases.map(() => []);
    for (const [i, { code }] of cases.entries()) writeFileSync(join(cwd, i + '.ts'), code);
    for (const { filename, message, labels } of lint(cwd, cases.length)) {
      actual[Number.parseInt(filename, 10)].push(`${labels[0].span.offset} ${message}`);
    }
    for (const [i, { code, reports }] of cases.entries()) {
      if (vectors) {
        const expected = reports.flatMap((group, route) =>
          group.map((r) => [route, r.id, r.index]),
        );
        assert.deepEqual(vectors[i], expected, `Lean mismatch at case ${i}\n${code}`);
      }
      const expected = reports
        .flat()
        .map((r) => r.label)
        .sort();
      assert.deepEqual(
        actual[i].sort(),
        expected,
        `Diagnostic mismatch for ${rule} at case ${i}\n${code}\nExpected ${JSON.stringify(expected)}, got ${JSON.stringify(actual[i])}`,
      );
    }
  });
});
