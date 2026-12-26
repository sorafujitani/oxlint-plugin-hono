import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Hono } from 'hono';
import { expect, test } from 'vitest';
import { config, lint, workspace } from './oxlint.mjs';

// Run all inputs in one process. Include the source in failures so each case is reproducible.
function runCases(rules, cases) {
  return workspace((cwd) => {
    config(cwd, { rules });
    const expected = [];
    for (const [index, { code, reports }] of cases.entries()) {
      writeFileSync(join(cwd, `${index}.ts`), code);
      for (const rule of reports) expected.push(`${code}: ${rule}`);
    }
    const actual = lint(cwd, cases.length).map(({ filename, code }) => {
      const index = Number.parseInt(filename, 10);
      return `${cases[index].code}: ${code.slice(5, -1)}`;
    });
    return { actual: actual.sort(), expected: expected.sort() };
  });
}

test('TypeScript wrappers preserve the reports for equivalent expressions', () => {
  const cases = [];
  const wrappers = [
    (s) => s,
    (s) => `(${s} as const)`,
    (s) => `(${s} satisfies unknown)`,
    (s) => `(${s}!)`,
  ];
  for (const methods of wrappers) {
    for (const paths of wrappers) {
      for (const method of ['get', 'post', 'put']) {
        const code = `const app = new Hono();
          app.on(${methods("['GET', 'POST']")}, ${paths("['/orders/:id/:id', '/other']")}, h);
          app.${method}('/other', h);`;
        const reports = ['no-duplicate-path-params', 'max-path-name-length', 'valid-route-path'];
        if (method !== 'put') reports.push('no-duplicate-routes');
        cases.push({ code, reports });
      }
    }
  }
  const { actual, expected } = runCases(
    {
      'hono/no-duplicate-path-params': 'error',
      'hono/no-duplicate-routes': 'error',
      'hono/max-path-name-length': ['warn', { max: 5 }],
      'hono/valid-route-path': ['warn', { disallowedWords: ['orders'] }],
    },
    cases,
  );
  expect(actual).toEqual(expected);
});

test('type-only changes to the handler, context or response preserve diagnostics', () => {
  const cases = [];
  const wrappers = [
    (s) => s,
    (s) => `(${s} as any)`,
    (s) => `(${s} satisfies unknown)`,
    (s) => `(${s}!)`,
  ];
  for (const handler of wrappers) {
    for (const context of wrappers) {
      for (const expression of wrappers) {
        const body = `const id = ${expression(context('c') + '.req')}.param('missing');
          ${expression(context('c') + '.json({ id })')};`;
        cases.push({
          code: `app.get('/:id', ${handler(`((c) => { ${body} })`)});`,
          reports: ['param-name-mismatch', 'no-unused-context-response'],
        });
      }
    }
  }
  const { actual, expected } = runCases(
    { 'hono/param-name-mismatch': 'error', 'hono/no-unused-context-response': 'error' },
    cases,
  );
  expect(actual).toEqual(expected);
});

test('unsupported paths agree with the first request through the default Hono router', async () => {
  const cases = [];
  for (const prefix of ['/files/*', '/files/x*', '/files/x*y', '/files']) {
    for (const suffix of [
      '/:name?',
      '/:name',
      '/:name?/tail',
      '//:name?',
      '/:name{a/b}?',
      '/:id{^abc}',
      '/:__proto__',
      '/:__proto__id',
    ]) {
      const path = prefix + suffix;
      const app = new Hono();
      app.get('/health', (c) => c.text('ok'));
      app.get(path, (c) => c.text('files'));
      const reports = [];
      try {
        const response = await app.request('/health');
        expect(response.status).toBe(200);
      } catch (error) {
        if (error.message !== 'Fatal error') throw error;
        reports.push('no-unsupported-route-path');
      }
      cases.push({ code: `app.get('${path}', h);`, reports });
    }
  }
  const { actual, expected } = runCases({ 'hono/no-unsupported-route-path': 'error' }, cases);
  expect(actual).toEqual(expected);
});

test('route reachability agrees with Hono for all trailing slash combinations', async () => {
  const cases = [];
  const paths = ['/users', '/users/', '/users//'];
  for (const strict of [true, false]) {
    for (const first of paths) {
      for (const second of paths) {
        const app = new Hono({ strict });
        app.get(first, (c) => c.text('first'));
        app.get(second, (c) => c.text('second'));
        // Non-strict mode removes one slash from the request, not the registration.
        const response = await app.request(strict ? second : second + '/');
        expect(response.status).toBe(200);
        cases.push({
          code: `const app = new Hono({strict: ${strict}}); app.get('${first}', a); app.get('${second}', b);`,
          reports: (await response.text()) === 'first' ? ['no-duplicate-routes'] : [],
        });
      }
    }
  }
  const { actual, expected } = runCases({ 'hono/no-duplicate-routes': 'error' }, cases);
  expect(actual).toEqual(expected);
});

test('comment text cannot change the count of lines with code', () => {
  const cases = [];
  for (const char of ['a', '文', '🎵']) {
    for (let length = 0; length <= 20; length++) {
      for (const statement of ['', 'log();']) {
        const code = `app.get('/', c => {\n/*${char.repeat(length)}*/ ${statement} /* note */\nreturn c.text('ok');\n});`;
        cases.push({ code, reports: statement ? ['max-lines-in-handler'] : [] });
      }
    }
  }
  const { actual, expected } = runCases(
    { 'hono/max-lines-in-handler': ['error', { max: 3, skipComments: true }] },
    cases,
  );
  expect(actual).toEqual(expected);
});
