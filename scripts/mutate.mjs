import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { workspace } from '../test/oxlint.mjs';

const rule = process.argv[2];
assert.match(rule ?? '', /^[a-z][a-z0-9-]*$/, 'Usage: node scripts/mutate.mjs <rule>');
const { default: mutations } = await import(`../test/mutations/${rule}.mjs`);
assert.ok(mutations.length > 0);

function passes(cwd) {
  const options = { cwd, timeout: 90000, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 };
  execFileSync(resolve('node_modules/.bin/tsdown'), [], options);
  const result = spawnSync(
    process.execPath,
    [resolve('node_modules/vitest/vitest.mjs'), 'run', `test/${rule}.test.mjs`, '--no-color'],
    options,
  );
  if (result.error) throw result.error;
  if (result.status === 0) return true;
  // A broken build, crash or missing test is not evidence of a detected mutation.
  const output = result.stdout + result.stderr;
  if (result.status !== 1 || !output.includes('AssertionError: Diagnostic mismatch for ' + rule)) {
    throw new Error(output);
  }
  return false;
}

workspace((cwd) => {
  for (const file of [
    'src',
    'test',
    'package.json',
    'tsconfig.json',
    'tsdown.config.ts',
    'vitest.config.ts',
  ]) {
    cpSync(file, join(cwd, file), { recursive: true });
  }
  symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'junction');
  assert.ok(passes(cwd), 'The unmodified implementation must pass first');
  let survivors = 0;
  for (const [file, from, to] of mutations) {
    assert.match(file, /^src\/[a-zA-Z0-9/-]+\.ts$/);
    const target = join(cwd, file);
    const original = readFileSync(target, 'utf8');
    assert.notEqual(from, to);
    assert.ok(
      from && original.split(from).length === 2,
      `Expected one occurrence of ${from} in ${file}`,
    );
    writeFileSync(
      target,
      original.replace(from, () => to),
    );
    const survived = passes(cwd);
    writeFileSync(target, original);
    if (survived) survivors++;
    console.log(survived ? 'SURVIVED' : 'Detected', file, JSON.stringify([from, to]));
  }
  console.log(
    `${rule}: ${mutations.length - survivors}/${mutations.length} detected, ${survivors} survived`,
  );
  if (survivors) process.exitCode = 1;
});
