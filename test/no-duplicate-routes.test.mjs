import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { Hono } from 'hono';
import { expect, test } from 'vitest';
import { checkCases } from './generated-cases.mjs';

const methods = ['get', 'post', 'all'];
const covers = (earlier, later) => earlier === 'all' || earlier === later;

// Force Hono to compile this path in isolation, before adding any competing routes.
async function accepted(path) {
  const app = new Hono();
  app.get('/health', (c) => c.text('ready'));
  app.get(path, (c) => c.text('ok'));
  try {
    expect(await (await app.request('/health')).text()).toBe('ready');
    return true;
  } catch (error) {
    if (error.message !== 'Fatal error') throw error;
    return false;
  }
}

// Optional cross-check: HONO_LEAN=lean pnpm exec vitest run test/no-duplicate-routes.test.mjs
function leanCounts() {
  const output = execFileSync(
    process.env.HONO_LEAN,
    ['-DwarningAsError=true', 'test/lean/no-duplicate-routes.lean'],
    { encoding: 'utf8' },
  );
  return JSON.parse(output.match(/^counts: (.+)$/m)[1]);
}

test('only accepted routes can cover every alternative of a later route', async () => {
  const cases = [];
  const counts = process.env.HONO_LEAN && leanCounts();
  for (const base of ['/users', '/files/*', '/files/x*', '/files/*/meta', '/files/x*y']) {
    // Witnesses distinguish the two normalized route keys, not arbitrary wildcard matches.
    const routes = [];
    for (const [suffix, witnesses] of [
      ['', ['']],
      ['/:id', ['/42']],
      ['/:name?', ['', '/42']],
      ['/:__proto__', ['/42']],
    ]) {
      const path = base + suffix;
      const valid = await accepted(path);
      for (const method of methods) {
        routes.push({ method, path, keys: valid ? witnesses : [] });
      }
    }
    const pairs = [];
    for (const a of routes) {
      for (const b of routes) {
        const duplicate =
          covers(a.method, b.method) &&
          b.keys.length > 0 &&
          b.keys.every((key) => a.keys.includes(key));
        pairs.push({
          code: `const app = new Hono(); app.${a.method}('${a.path}', h); app.${b.method}('${b.path}', h);`,
          count: Number(duplicate),
        });
      }
    }
    if (counts) {
      const vector = counts[base.endsWith('*') ? 1 : 0];
      assert.equal(vector.length, pairs.length, base);
      for (const [i, { count, code }] of pairs.entries()) {
        assert.equal(vector[i], count, code);
      }
    }
    cases.push(...pairs);
  }
  expect(cases).toHaveLength(720);
  checkCases('no-duplicate-routes', cases);
});

test('coverage survives invalid registrations and accounts for the mount prefix', () => {
  const cases = [];
  for (const short of methods) {
    for (const long of methods) {
      for (const probe of methods) {
        cases.push({
          code: `const app = new Hono();
            app.${short}('/users', h);
            app.all('/users/:__proto__', h);
            app.${long}('/users/:id', h);
            app.${probe}('/users/:name?', h);`,
          count: Number(covers(short, probe) && covers(long, probe)),
        });
        for (const base of ['/files/*', '/files/x*', '/users', '/files/*/meta']) {
          const validMount = !base.endsWith('*');
          cases.push({
            code: `const app = new Hono();
              app.${short}('${base}', h);
              const child = new Hono().${long}('/:name?', h);
              app.route('${base}', child);
              app.${probe}('${base}', h);`,
            count: Number(covers(short, probe) || (validMount && covers(long, probe))),
          });
        }
      }
    }
  }
  expect(cases).toHaveLength(135);
  checkCases('no-duplicate-routes', cases);
});
