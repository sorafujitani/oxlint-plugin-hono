import { Context } from 'hono';
import { expect, test } from 'vitest';
import { checkCases, checkVariants, leanOutput } from './generated-cases.mjs';

const rule = 'no-invalid-json-response';

function honoRejects(value) {
  const context = new Context(new Request('https://example.com/'));
  try {
    context.json(value);
    return 0;
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return 1;
  }
}

test('top-level and nested values agree with Hono across handler and type syntax', () => {
  const values = [
    ['undefined', undefined],
    ['void 42', undefined],
    ['function f() {}', function f() {}],
    ['() => null', () => null],
    ["Symbol('x')", Symbol('x')],
    ['null', null],
    ['false', false],
    ['0', 0],
    ["'undefined'", 'undefined'],
    ['NaN', Number.NaN],
  ];
  const handlers = [
    (arg) => `app.get('/', c => c.json(${arg}, 200));`,
    (arg) => `const h = ctx => ctx['json'](${arg}); app.on('GET', '/', h);`,
    (arg) => `app.onError((err, c) => (c as Context).json(${arg}));`,
    (arg) => `app.use(async (ctx, next) => ctx.json!(${arg}));`,
  ];
  const cases = [];
  for (const [source, value] of values) {
    for (const [expr, payload] of [
      [source, value],
      [`[${source}]`, [value]],
      [`{ name: ${source} }`, { name: value }],
    ]) {
      const count = honoRejects(payload);
      for (const arg of [expr, `(${expr}) as unknown`, `((${expr})! satisfies unknown)`]) {
        for (const handler of handlers) cases.push({ code: handler(arg), count });
      }
    }
  }
  expect(cases).toHaveLength(360);
  checkCases(rule, cases);
});

test('only value bindings shadow globals, independently in each scope', () => {
  const cases = [];
  // At file scope, Oxlint can merge a type declaration with the global Symbol binding.
  for (const declaration of [
    'type Symbol = string;',
    'interface Symbol {}',
    "import type { Symbol } from './types';",
  ]) {
    for (const arg of ['Symbol()', "Symbol('id')"]) {
      cases.push({ code: `${declaration} app.get('/', c => c.json(${arg}));`, count: 1 });
    }
  }
  for (const [params, hasUndefined, hasSymbol] of [
    ['', true, true],
    ['undefined', false, true],
    ['Symbol', true, false],
    ['undefined, Symbol', false, false],
  ]) {
    for (const types of ['', 'type Symbol = string;', 'interface Symbol {}']) {
      for (const [arg, global] of [
        ['undefined', hasUndefined],
        ['Symbol()', hasSymbol],
        ['(Symbol as any)()', hasSymbol],
        ['void undefined', true],
      ]) {
        for (const name of ['c', 'ctx']) {
          cases.push({
            code: `function register(${params}) {
              app.get('/', ${name} => { ${types} return ${name}.json(${arg}); });
            }`,
            count: Number(global),
          });
        }
      }
    }
  }
  expect(cases).toHaveLength(102);
  checkCases(rule, cases);
});

test('unknown values, other arguments and unrelated calls do not produce reports', () => {
  const cases = [];
  for (const value of ['undefined', 'Symbol()', 'void 0', '() => 1', 'function () {}']) {
    for (const code of [
      `app.get('/', c => c.json(null, ${value}));`,
      `app.get('/', c => c.json(ok ? ${value} : null));`,
      `app.get('/', c => c.json(load(${value})));`,
      `app.get('/', c => c.json(...[${value}]));`,
      `app.get('/', c => { const x = ${value}; return c.json(x); });`,
      `app.get('/', c => c.req.json(${value}));`,
      `app.get('/', c => c.text(${value}));`,
      `app.get('/', c => values.map(c => c.json(${value})));`,
      `app.get('/', c => { { const c = other; return c.json(${value}); } });`,
      `app.get('/', c => { c = other; return c.json(${value}); });`,
      `app.get('/', (c: Request) => c.json(${value}));`,
      `const f = c => c.json(${value}); new Map().get(f);`,
      `let f = c => c.json(${value}); f = other; app.get('/', f);`,
    ])
      cases.push({ code, count: 0 });
  }
  expect(cases).toHaveLength(65);
  checkCases(rule, cases);
});

test.runIf(process.env.HONO_LEAN)('Oxlint matches the Lean model', () => {
  const output = leanOutput(rule);
  const cases = [...output.matchAll(/^case ([01]) (.+)$/gm)].map(([, count, code]) => ({
    code,
    count: Number(count),
  }));
  expect(cases).toHaveLength(250);
  checkCases(rule, cases);
});

test('handler helpers and type-only this parameters preserve JSON errors', () => {
  const groups = [];
  for (const arg of ['undefined', 'void 0', 'Symbol()', 'null', '{name: undefined}']) {
    const body = `c.json(${arg})`;
    const helper = "import { defineHandler } from 'hono/handler'; ";
    groups.push([
      `app.get('/', c => ${body})`,
      helper + `app.get('/', defineHandler(c => ${body}))`,
      helper + `defineHandler({})(function(this: void, c) { return ${body}; })`,
      `app.get('/', function(this: void, c) { return ${body}; })`,
      `app.onError(function(this: void, err, c) { return ${body}; })`,
    ]);
  }
  expect(checkVariants(rule, groups)).toEqual([1, 1, 1, 0, 0]);
});
