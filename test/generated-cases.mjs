import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { config, lint, workspace } from './oxlint.mjs';

// Batch the inputs in one Oxlint process, keeping duplicate source texts distinct.
export function checkCases(rule, cases) {
  assert.ok(cases.length > 0);
  workspace((cwd) => {
    config(cwd, { rules: { ['hono/' + rule]: 'error' } });
    for (const [i, { code }] of cases.entries()) {
      writeFileSync(join(cwd, i + '.ts'), code);
    }
    const counts = new Map();
    for (const diagnostic of lint(cwd, cases.length)) {
      assert.equal(diagnostic.code, 'hono(' + rule + ')');
      const file = basename(diagnostic.filename);
      counts.set(file, (counts.get(file) ?? 0) + 1);
    }
    for (const [i, { code, count }] of cases.entries()) {
      const actual = counts.get(i + '.ts') ?? 0;
      assert.equal(
        actual,
        count,
        `Diagnostic mismatch for ${rule} at case ${i}: expected ${count}, got ${actual}\n${code}`,
      );
    }
  });
}
