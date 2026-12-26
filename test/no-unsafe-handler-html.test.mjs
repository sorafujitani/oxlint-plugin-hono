import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import { expect, test } from 'vitest';
import { checkCases } from './generated-cases.mjs';

const rule = 'no-unsafe-handler-html';
const methods = ['query', 'param', 'header'];
const schema = { '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value }) } };
const factories = [
  ['defineHandler', defineHandler],
  ['defineHandler({ query: schema })', defineHandler({ query: schema })],
  [
    'defineHandler({ query: schema, response: schema })',
    defineHandler({ query: schema, response: schema }),
  ],
  ['defineHandler({ response: undefined })', defineHandler({ response: undefined })],
];
const uses = [[], [false], [true], [true, true], [true, false], [false, true]];

// A standalone handler can still be mounted directly. Probe every actual responder
// and count the return site once even if several routes expose it.
async function probe(handler, routes, code) {
  const marker = '<b>hello</b>';
  const encoded = encodeURIComponent(marker);
  let exposed = false;
  for (const custom of routes.length ? routes : [false]) {
    const app = new Hono();
    app.get(
      '/:id',
      custom ? handler.respondWith((c, value) => c.text(String(value.id ?? value))) : handler,
    );
    const response = await app.request('/' + encoded + '?id=' + encoded, {
      headers: { id: marker },
    });
    assert.equal(response.status, 200, code);
    const body = await response.text();
    assert.ok(body.includes(marker), code);
    if (response.headers.get('content-type')?.startsWith('text/html') && body === marker)
      exposed = true;
  }
  return Number(exposed);
}

// Set HONO_LEAN to a Lean 4 executable to cross-check the formal model too.
function leanVectors() {
  if (!process.env.HONO_LEAN) return;
  const output = execFileSync(process.env.HONO_LEAN, ['test/lean/' + rule + '.lean'], {
    encoding: 'utf8',
  });
  return output.split('\n').filter((line) => line.startsWith('html '));
}

test('direct returns agree with the responses Hono serves for each combination of routes', async () => {
  const cases = [];
  const vectors = leanVectors();
  for (const [i, [factory, create]] of factories.entries()) {
    for (const [j, routes] of uses.entries()) {
      const mounts = routes
        .map((custom, k) => `app.get('/${k}/:id', ${custom ? 'h.respondWith(toText)' : 'h'});`)
        .join('\n');
      for (const method of methods) {
        for (const key of ['', 'id']) {
          const read = (c) => c.req[method](key);
          const input = JSON.stringify({ factory, routes, method, key });
          const count = await probe(create(read), routes, input);
          if (vectors)
            assert.ok(vectors.includes(`html ${i} ${j} ${Number(!!key)} ${count}`), input);
          const literal = JSON.stringify(key);
          for (const handler of [
            `c => c.req.${method}(${literal})`,
            `async ctx => { return await ctx.req['${method}'](${key ? 'name' : ''}); }`,
            `function (c) { return (c.req.${method}(${literal}) as unknown); }`,
            `ctx => ctx.req?.${method}(name)!`,
            `ctx => ctx.req?.${method}!(name)`,
            `ctx => (ctx?.req).${method}(name)`,
            `ctx => (ctx.req?.${method})(name)`,
            `async ctx => (await ctx.req)?.${method}(name)!`,
            `async ctx => (await ctx).req?.${method}(name)!`,
          ]) {
            const code = `import { defineHandler } from 'hono/handler';
              const name = ${literal};
              const h = ${factory}(${handler});
              ${mounts}`;
            cases.push({ code, count });
          }
        }
      }
    }
  }
  if (vectors) assert.equal(vectors.length, factories.length * uses.length * 2);
  expect(new Set(cases.map(({ code }) => code)).size).toBe(1296);
  checkCases(rule, cases);
});

test('only direct returns from the final Hono context count', () => {
  const cases = [];
  for (const method of methods) {
    for (const context of ['c', 'ctx']) {
      const read = `${context}.req.${method}('id')`;
      const handler = `${context} => ${read}`;
      for (const [expression, count] of [
        [`make(auth, ${handler})`, 1],
        [`const read = ${handler}; const alias = read; make(alias)`, 1],
        [`const h = make(${handler}); type T = typeof h.respondWith; h.respondWith(toText)`, 0],
        [`const opts = {}; opts.response! = schema; make(opts)(${handler})`, 0],
        [`const opts = {}; (opts.response as typeof schema) = schema; make(opts)(${handler})`, 0],
        [`(await make(${handler})).respondWith(toText)`, 0],
        [`make(async ${context} => await await ${context}.req?.${method}('id')!)`, 1],
        [`(make?.(${handler})).respondWith(toText)`, 0],
        [`make(${handler}, () => 'ok')`, 0],
        [`make(${context} => ${context}.text(${read}))`, 0],
        [`make(${context} => ({ value: ${read} }))`, 0],
        [`make(${context} => { const inner = () => ${read}; return 'ok'; })`, 0],
        [`make(${context} => { { const ${context} = other; return ${read}; } })`, 0],
        [`make(${context} => { if (ok) return ${read}; return ${read}; })`, 2],
      ]) {
        for (const source of ['hono/handler', 'other']) {
          cases.push({
            code: `import { defineHandler as make } from '${source}'; ${expression};`,
            count: source === 'other' ? 0 : count,
          });
        }
      }
    }
  }
  cases.push({
    code: "import { defineHandler } from 'hono/handler'; const a = b; const b = a; defineHandler(a);",
    count: 0,
  });
  for (const method of methods) {
    const prefix = `import { defineHandler } from 'hono/handler';
      function read(c) { return c.req.${method}('id'); }`;
    for (const [registration, count] of [
      ['const alias = read; read = other; defineHandler(alias);', 1],
      ['read = other; const alias = read; defineHandler(alias);', 0],
      [
        'function mount() { const alias = read; return defineHandler(alias); } read = other; mount();',
        0,
      ],
      ['const alias = await read; defineHandler(alias);', 1],
      ['defineHandler(await read);', 1],
    ]) {
      cases.push({ code: prefix + registration, count });
    }
  }
  expect(new Set(cases.map(({ code }) => code)).size).toBe(184);
  checkCases(rule, cases);
});
