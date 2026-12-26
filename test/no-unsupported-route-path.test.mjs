import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { Hono } from 'hono';
import { expect, test } from 'vitest';
import { unsupportedRoutePathReason } from '../src/analysis/paths';
import { checkCases } from './generated-cases.mjs';

const rule = 'no-unsupported-route-path';

// Keep the Cartesian product in sync with the Lean vectors. The slash in a
// parameter pattern is intentional: Hono expands optionals on raw boundaries.
function* routes() {
  for (const parent of ['*', 'x*', 'x*y', 'files', '*/dir', ':part*?', ':part{.*}', '*/:x?/dir']) {
    for (const child of [
      ':name?',
      '/:name?',
      ':name',
      ':name{[0-9]+}?',
      ':name{a/b}?',
      'literal?',
      'x:y?',
      ':id{^abc}',
      ':__proto__',
      ':__proto__?',
      ':__proto__{[a-z]+}',
      ':__proto__-id',
      ':__proto__x',
      ':__proto__9',
      ':__proto___',
      '__proto__',
    ]) {
      for (const tail of ['', '/', '/details', '/:end?']) {
        const base = '/root/' + parent;
        const path = '/' + child + tail;
        yield { base, path, full: base + path };
      }
    }
  }
}

async function rejected(code, register) {
  const app = new Hono();
  app.get('/health', (c) => c.text('ok'));
  register(app, (c) => c.text('route'));
  // The first request forces the default router to try its alternatives.
  let response;
  try {
    response = await app.request('/health');
  } catch (error) {
    assert.equal(error.message, 'Fatal error', code);
    return 1;
  }
  assert.equal(await response.text(), 'ok', code);
  return 0;
}

test('direct and prefixed registrations agree with Hono on the first unrelated request', async () => {
  const cases = [];
  for (const { base, path, full } of routes()) {
    const direct = `app.get('${full}', h);`;
    const prefixed = `app.basePath('${base}').on(['GET', 'POST'], ['/ok', '${path}'] as const, h);`;
    cases.push(
      { code: direct, count: await rejected(direct, (app, h) => app.get(full, h)) },
      {
        code: prefixed,
        count: await rejected(prefixed, (app, h) =>
          app.basePath(base).on(['GET', 'POST'], ['/ok', path], h),
        ),
      },
    );
  }
  expect(new Set(cases.map(({ count }) => count))).toEqual(new Set([0, 1]));
  checkCases(rule, cases);
});

// Set HONO_LEAN to the Lean 4 executable to check the proof model against the
// same corpus without making Lean a prerequisite for using the plugin.
test.runIf(process.env.HONO_LEAN)(
  'Lean and the TypeScript path check agree on every generated reason',
  () => {
    const output = execFileSync(process.env.HONO_LEAN, [`test/lean/${rule}.lean`], {
      encoding: 'utf8',
    });
    const vectors = output.split('\n').filter((line) => line.startsWith('/'));
    const expected = Array.from(
      routes(),
      ({ full }) => full + '\t' + (unsupportedRoutePathReason(full) ?? 'ok'),
    );
    expect(vectors).toEqual(expected);
  },
);
