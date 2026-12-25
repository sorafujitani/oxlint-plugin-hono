import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

export function workspace(run) {
  mkdirSync('.work', { recursive: true });
  const cwd = mkdtempSync(resolve('.work/lint-'));
  try {
    return run(cwd);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

export function config(cwd, settings) {
  writeFileSync(
    resolve(cwd, '.oxlintrc.json'),
    JSON.stringify({
      plugins: [],
      categories: { correctness: 'off' },
      jsPlugins: [{ name: 'hono', specifier: resolve('dist/index.mjs') }],
      ...settings,
    }),
  );
}

export function runOxlint(cwd, fix = false, configFile = '.oxlintrc.json') {
  const require = createRequire(resolve(cwd, 'package.json'));
  const cli = resolve(require.resolve('oxlint/package.json'), '../bin/oxlint');
  const result = spawnSync(
    process.execPath,
    [
      cli,
      '--no-ignore',
      '--threads=1',
      '-f',
      'json',
      '-c',
      configFile,
      ...(fix ? ['--fix'] : []),
      '.',
    ],
    { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  assert.ok([0, 1].includes(result.status), result.stderr || result.stdout);
  return result;
}

export function lint(cwd, files, fix, configFile) {
  const result = runOxlint(cwd, fix, configFile);
  const { diagnostics, number_of_files } = JSON.parse(result.stdout);
  assert.equal(number_of_files, files, result.stderr);
  for (const diagnostic of diagnostics) {
    assert.match(diagnostic.code ?? '', /^hono\(/, JSON.stringify(diagnostic));
  }
  assert.equal(
    result.status,
    Number(diagnostics.some((d) => d.severity === 'error')),
    result.stderr,
  );
  return diagnostics;
}
