import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { config, lint, workspace } from './oxlint.mjs';

export function leanOutput(rule) {
  return execFileSync(
    process.env.HONO_LEAN,
    ['-DwarningAsError=true', 'test/lean/' + rule + '.lean'],
    { encoding: 'utf8' },
  );
}

// Keep diagnostics grouped by input, even when several cases have identical source text.
export function lintCases(rules, cases) {
  assert.ok(cases.length > 0);
  return workspace((cwd) => {
    config(cwd, { rules });
    const results = cases.map(() => []);
    for (const [i, { code }] of cases.entries()) {
      writeFileSync(join(cwd, i + '.ts'), code);
    }
    for (const diagnostic of lint(cwd, cases.length)) {
      results[Number(basename(diagnostic.filename, '.ts'))].push(diagnostic);
    }
    return results;
  });
}

export function checkCases(rule, cases) {
  const results = lintCases({ ['hono/' + rule]: 'error' }, cases);
  for (const [i, { code, count }] of cases.entries()) {
    const reports = results[i];
    for (const report of reports) assert.equal(report.code, 'hono(' + rule + ')');
    assert.equal(
      reports.length,
      count,
      `Diagnostic mismatch for ${rule} at case ${i}: expected ${count}, got ${reports.length}\n${code}`,
    );
  }
}
