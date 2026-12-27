import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import plugin, { all, recommended } from 'oxlint-plugin-hono';
import { checkVariants } from './generated-cases.mjs';
import { suites } from './cases';
import { config, lint, runOxlint, workspace } from './oxlint.mjs';

test('the presets expose the public rule IDs and severities', () => {
  expect(recommended.rules).toEqual({
    'hono/param-name-mismatch': 'error',
    'hono/no-duplicate-path-params': 'error',
    'hono/no-unsupported-route-path': 'error',
    'hono/no-duplicate-routes': 'error',
    'hono/no-multiple-next': 'error',
    'hono/no-unused-context-response': 'error',
    'hono/no-invalid-json-response': 'error',
    'hono/prefer-http-exception': 'warn',
    'hono/no-commented-out-route': 'warn',
    'hono/max-path-name-length': 'warn',
  });
  expect(Object.keys(plugin.rules)).toHaveLength(21);
  expect(Object.keys(all.rules)).toHaveLength(21);
  for (const [id, rule] of Object.entries(plugin.rules)) {
    expect(typeof rule.createOnce).toBe('function');
    const key = 'hono/' + id;
    expect(all.rules[key]).toBe(recommended.rules[key] ?? 'warn');
  }
});

test('the examples in each rule guide match its configuration', () => {
  workspace((cwd) => {
    const overrides = [];
    const expected = new Set();
    for (const id of Object.keys(plugin.rules)) {
      const guide = readFileSync(`src/rules/${id}/README.md`, 'utf8');
      const settings = guide.match(/```json\n([\s\S]+?)\n```/);
      if (!settings) throw new Error(`Missing JSON configuration in ${id}/README.md`);
      const rules = JSON.parse(settings[1]);
      const key = `hono/${id}`;
      expect(Object.keys(rules)).toEqual([key]);
      const level = Array.isArray(rules[key]) ? rules[key][0] : rules[key];
      expect(level).toBe(all.rules[key]);
      const files = [];
      for (const heading of ['Incorrect', 'Correct']) {
        const section = guide.split(`## ${heading}\n`)[1]?.split('\n## ')[0];
        const example = section?.match(/```ts\n([\s\S]+?)\n```/);
        if (!example) throw new Error(`Missing ${heading} example in ${id}/README.md`);
        const filename = `${id}-${heading}.ts`;
        files.push(filename);
        writeFileSync(join(cwd, filename), example[1]);
        if (heading === 'Incorrect') expected.add(`${filename}:hono(${id})`);
      }
      overrides.push({ files, rules });
    }
    config(cwd, { overrides });
    const results = lint(cwd, overrides.length * 2);
    expect(new Set(results.map((d) => `${d.filename}:${d.code}`))).toEqual(expected);
  });
});

test.each(Object.keys(plugin.rules))('%s rejects unknown options', (id) => {
  workspace((cwd) => {
    writeFileSync(join(cwd, 'app.ts'), 'const app = new Hono();');
    config(cwd, { rules: { ['hono/' + id]: ['error', { unexpected: true }] } });
    const { status, stdout, stderr } = runOxlint(cwd);
    expect(status).toBe(1);
    expect(stdout + stderr).toContain(`'hono/${id}'`);
    expect(stdout + stderr).toMatch(/does not accept options|Options validation failed/);
  });
});

const fixtures = Object.entries(suites).flatMap(([id, suite]) =>
  [...suite.valid, ...suite.invalid].map((entry, i) => ({
    id,
    filename: `${id}-${i}.ts`,
    ...(typeof entry === 'string' ? { code: entry } : entry),
  })),
);

test('the CLI honors per-file rule options, findings and fixes', () => {
  workspace((cwd) => {
    const overrides = [];
    const expected = [];
    for (const { filename, id, code, options = [], errors = [] } of fixtures) {
      writeFileSync(join(cwd, filename), code);
      overrides.push({ files: [filename], rules: { ['hono/' + id]: ['error', ...options] } });
      for (let i = 0; i < errors.length; i++) expected.push(`${filename}:hono(${id}):error`);
    }
    config(cwd, { overrides });
    const findings = lint(cwd, fixtures.length);
    expect(findings.map((d) => `${d.filename}:${d.code}:${d.severity}`).sort()).toEqual(
      expected.sort(),
    );

    lint(cwd, fixtures.length, true);
    for (const { filename, code, output } of fixtures) {
      expect(readFileSync(join(cwd, filename), 'utf8')).toBe(output ?? code);
    }
  });
});

for (const [name, preset] of Object.entries({ recommended, all })) {
  test(`${name} runs the corpus together without losing default-option diagnostics`, () => {
    workspace((cwd) => {
      config(cwd, { rules: preset.rules });
      for (const { filename, code } of fixtures) writeFileSync(join(cwd, filename), code);
      const findings = lint(cwd, fixtures.length);
      const counts = new Map();
      for (const { filename, code, severity } of findings) {
        const key = code.replace(/^hono\((.+)\)$/, 'hono/$1');
        expect(preset.rules[key]).toBe(severity === 'warning' ? 'warn' : 'error');
        const target = filename + ':' + code;
        counts.set(target, (counts.get(target) ?? 0) + 1);
      }
      for (const { filename, id, options, errors = [] } of fixtures) {
        if (options || !preset.rules['hono/' + id]) continue;
        expect(counts.get(`${filename}:hono(${id})`) ?? 0).toBe(errors.length);
      }
    });
  });
}

test('only the invalid path is reported when both route rules are enabled', () => {
  workspace((cwd) => {
    config(cwd, {
      rules: { 'hono/no-unsupported-route-path': 'error', 'hono/no-duplicate-routes': 'error' },
    });
    writeFileSync(
      join(cwd, 'app.ts'),
      `const app = new Hono();
app.get('/files/*/:name?', c => c.text('first'));
app.get('/files/*', c => c.text('second'));`,
    );
    expect(lint(cwd, 1)).toMatchObject([
      {
        code: 'hono(no-unsupported-route-path)',
        labels: [{ span: { line: 2, column: 9, length: 17 } }],
      },
    ]);
  });
});

test('route conflicts use registration order and the pre-mount snapshot', () => {
  workspace((cwd) => {
    config(cwd, { rules: recommended.rules });
    writeFileSync(
      join(cwd, 'app.ts'),
      `const app = new Hono({strict: false});
app.get('/u/:name', h);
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
app.route('/sub', child);`,
    );
    const findings = lint(cwd, 1);
    expect(findings).toHaveLength(7);
    expect(findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'hono(no-duplicate-routes)',
          message:
            "'GET /u/:value?' is already registered on line 2. The handler registered here is unreachable.",
          labels: [{ span: expect.objectContaining({ line: 4, column: 5, length: 3 }) }],
        }),
        expect.objectContaining({
          message:
            "Mounting at '/sub' registers 'GET /sub/p', which is already registered on line 12.",
          labels: [{ span: expect.objectContaining({ line: 15, column: 5, length: 5 }) }],
        }),
      ]),
    );
  });
});

test('shared handler resolution respects shadowing and file-local thresholds', () => {
  workspace((cwd) => {
    const overrides = [1, 10, 1].map((max, i) => {
      const filename = `app-${i}.ts`;
      writeFileSync(
        join(cwd, filename),
        `const h = (c) => {
  if (c.req.param('x')) return 1;
  return 0;
};
app.get('/foo', wrap(h));
{ const h = c => c.text('ok'); app.get('/foo', h); }`,
      );
      return {
        files: [filename],
        rules: {
          'hono/max-return': ['error', { max }],
          'hono/max-lines-in-handler': ['warn', { max }],
        },
      };
    });
    config(cwd, { overrides });
    expect(
      lint(cwd, 3)
        .map((d) => [d.filename, d.code, d.labels[0].span.line])
        .sort(),
    ).toEqual([
      ['app-0.ts', 'hono(max-lines-in-handler)', 1],
      ['app-0.ts', 'hono(max-return)', 1],
      ['app-2.ts', 'hono(max-lines-in-handler)', 1],
      ['app-2.ts', 'hono(max-return)', 1],
    ]);
  });
});

test('route checks preserve diagnostics when paths are named and this is type-only', () => {
  const examples = [
    [
      'param-name-mismatch',
      '/:id',
      "app.get(PATH, function(THIS c) { return c.req.param('other'); });",
    ],
    ['no-duplicate-path-params', '/:id/:id', 'app.get(PATH, h);'],
    [
      'no-duplicate-routes',
      '/items',
      'app.get(PATH, function(THIS c) { return c.text("ok"); }); app.get(PATH, h);',
    ],
    ['max-path-name-length', '/abcdefghijklmnopqrstuvwxyz0123456789', 'app.get(PATH, h);'],
    ['global-middleware-placement', '*', "app.get('/items', h); app.use(PATH, auth);"],
    ['route-grouping', '/items', "app.get(PATH, h); app.get('/other', h); app.post(PATH, h);"],
    [
      'no-multiple-next',
      '/items',
      'app.use(PATH, async function(THIS c, next) { await next(); await next(); });',
    ],
    [
      'no-unused-context-response',
      '/items',
      "app.get(PATH, function(THIS c) { c.text('unused'); });",
    ],
  ];
  for (const [rule, path, body] of examples) {
    const app = 'const app = new Hono(); ';
    const literal = JSON.stringify(path);
    const reference = app + body.replaceAll('PATH', literal).replace('THIS ', '');
    const variant =
      app +
      `const path = ${literal}; ` +
      body.replaceAll('PATH', 'path').replace('THIS ', 'this: void, ');
    expect(checkVariants(rule, [[reference, variant]])).toEqual([1]);
  }
});
