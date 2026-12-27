import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import { expect, test } from 'vitest';
import { checkCases, checkVariants, leanOutput } from './generated-cases.mjs';

const rule = 'no-bypassed-response-validation';
const helper = "import { defineHandler } from 'hono/handler';\n";

test('only the final handler can bypass a guaranteed response schema', () => {
  // Apply properties in source order. An unknown spread can always clear response.
  const fields = [
    ['response: schema', { response: true }],
    ["['response']: undefined", { response: undefined }],
    ['...options', { response: undefined }],
    ['param: params', {}],
  ];
  const roles = [
    (o, e) => `defineHandler({${o}})(ctx => ${e})`,
    (o, e) => `defineHandler({${o}})(ctx => ${e}, () => user)`,
    (o, e) => `defineHandler({query: (input, ctx) => ${e}, ${o}})(() => user)`,
    (o, e) => `defineHandler({${o}})(() => user).respondWith(ctx => ${e})`,
    (o, e) =>
      `defineHandler({${o}})(ctx => { function nested(ctx) { return ${e}; } return user; })`,
  ];
  const results = ['ctx.json(user)', 'user', "ctx.redirect('/login')"];
  const cases = [];
  let sequences = [[]];
  for (let length = 0; length <= 3; length++) {
    for (const sequence of sequences) {
      const options = sequence.map(([source]) => source).join(', ');
      const effective = Object.assign({}, ...sequence.map(([, value]) => value));
      for (const role of roles) {
        for (const result of results) {
          cases.push({
            code: helper + role(options, result),
            count: Number(!!effective.response && role === roles[0] && result === results[0]),
          });
        }
      }
    }
    sequences = sequences.flatMap((seq) => fields.map((field) => [...seq, field]));
  }

  expect(cases).toHaveLength((1 + 4 + 16 + 64) * 5 * 3);

  if (process.env.HONO_LEAN) {
    const vector = leanOutput(rule).match(/^reports=([01]+)$/m)?.[1];
    assert.equal(vector?.length, cases.length);
    cases.forEach(({ count, code }, i) => assert.equal(Number(vector[i]), count, code));
  }
  checkCases(rule, cases);
});

test('diagnostics agree with fields escaping a real Hono response schema', async () => {
  const user = { id: '1', extra: 'internal' };
  const schema = {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate: ({ id }) => ({ value: { id } }),
    },
  };
  const cases = [];
  for (const enabled of [false, true]) {
    for (const handler of [() => user, (c) => c.json(user, 201), (c) => c.redirect('/login')]) {
      for (const custom of [false, true]) {
        const respond = (c, value) => (value instanceof Response ? value : c.json(value));
        const route = defineHandler(enabled ? { response: schema } : {})(handler);
        const app = new Hono().get('/', custom ? route.respondWith(respond) : route);
        const res = await app.request('/');
        const code =
          helper +
          `defineHandler(${enabled ? '{response: schema}' : '{}'})(${handler})` +
          (custom ? `.respondWith(${respond})` : '');
        expect([200, 201, 302]).toContain(res.status);
        const json = res.status === 302 ? null : await res.json();
        cases.push({ code, count: Number(enabled && json?.extra === user.extra) });
      }
    }
  }
  checkCases(rule, cases);
});

test('each direct return belongs to its own handler and context binding', () => {
  const cases = [];
  for (const [response, enabled] of [
    ['schema', true],
    ['void 0', false],
    ['absent', false],
  ]) {
    for (const [receiver, bound] of [
      ['ctx', true],
      ['input', false],
      ['other', false],
    ]) {
      for (const [method, json] of [
        ['.json', true],
        ["['json']", true],
        ['.text', false],
      ]) {
        for (const branches of [1, 2, 3]) {
          const returns = Array.from(
            { length: branches },
            (_, i) => `if (choice === ${i}) return await (${receiver}${method}(user) as Response);`,
          );
          cases.push({
            code:
              helper +
              `
              const none = undefined, absent = none;
              const options = { response: ${response} } as const;
              const factory = defineHandler(options);
              factory(${'ctx => ctx.json(error), '.repeat(branches)}read);
              async function read(ctx, input) {
                if (shadow) { const ctx = other; return ctx.json(user); }
                ${returns.join('\n')}
                return user;
              }`,
            count: enabled && bound && json ? branches : 0,
          });
        }
      }
    }
  }
  expect(cases).toHaveLength(3 ** 4);
  checkCases(rule, cases);
});

test('optional chains and assertions preserve the response method and its receiver', () => {
  const cases = [];
  for (const receiver of ['ctx', 'other']) {
    for (const method of ['json', 'text']) {
      const member = receiver + '?.' + method;
      for (const expression of [
        member + '(user)!',
        '(' + member + '!)(user)',
        '(' + member + '!)!(user)',
        'await await ' + member + '(user)',
      ]) {
        cases.push({
          code: helper + 'defineHandler({ response: schema })(async ctx => ' + expression + ')',
          count: Number(receiver === 'ctx' && method === 'json'),
        });
      }
    }
  }
  expect(new Set(cases.map(({ code }) => code)).size).toBe(16);
  checkCases(rule, cases);
});

test('aliases capture the handler at the time of the read', () => {
  const prefix =
    helper +
    `
    const wrap = defineHandler({ response: schema });
    function read(c) { return c.json(user); }
    const plain = () => user;
  `;
  const registrations = [
    ['const alias = read; read = plain; wrap(alias);', 1],
    ['read = plain; const alias = read; wrap(alias);', 0],
    ['function mount() { const alias = read; return wrap(alias); } read = plain; mount();', 0],
    ['const alias = await read; wrap(alias);', 1],
    ['wrap(await read);', 1],
  ];
  const cases = registrations.map(([code, count]) => ({ code: prefix + code, count }));
  expect(cases).toHaveLength(5);
  checkCases(rule, cases);
});

test('extracting options and rewriting branches preserve validation diagnostics', () => {
  const groups = [];
  for (const options of ['{response: schema}', '{}']) {
    for (const result of ['c.json(user)', 'user']) {
      const block = `c => { if (ok) return ${result}; return user; }`;
      const ternary = `c => ok ? ${result} : user`;
      const alias = helper + `const opts = ${options}; const config = opts; defineHandler(config)`;
      groups.push([
        helper + `defineHandler(${options})(${block})`,
        alias + `(${block})`,
        helper + `defineHandler(${options})(${ternary})`,
        alias + `(c => !ok ? user : ${result})`,
      ]);
    }
  }
  expect(checkVariants(rule, groups)).toEqual([1, 0, 0, 0]);
});
