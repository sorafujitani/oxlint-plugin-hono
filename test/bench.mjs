import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import * as presets from 'oxlint-plugin-hono/oxlint';
import { config, lint, workspace } from './oxlint.mjs';

const runs = 8;
function median(samples) {
  const sorted = samples.toSorted((a, b) => a - b);
  return (sorted[runs / 2 - 1] + sorted[runs / 2]) / 2;
}

function benchmark(files, routesPerFile, preset) {
  workspace((cwd) => {
    for (let f = 0; f < files; f++) {
      const code = [
        "import { Hono } from 'hono';",
        'const app = new Hono();',
        'const handler = c => c.json({ id: c.req.param("id") });',
        ...Array.from({ length: routesPerFile }, (_, i) =>
          i % 2
            ? `app.post('/v${f}/p${i}/:id', handler);`
            : `app.get('/v${f}/p${i}/:id', c => c.text(c.req.param('id')));`,
        ),
        `app.get('/v${f}/p0/:name', handler);`,
      ];
      writeFileSync(join(cwd, `app-${f}.ts`), code.join('\n'));
    }

    config(cwd, { rules: presets[preset].rules });
    const expected = lint(cwd, files)
      .map((d) => JSON.stringify(d))
      .sort();
    assert.equal(
      expected.filter((line) => line.includes('hono(no-duplicate-routes)')).length,
      files,
    );
    const samples = [];
    for (let pass = 0; pass < runs; pass++) {
      const start = performance.now();
      const findings = lint(cwd, files);
      samples.push(performance.now() - start);
      assert.deepEqual(findings.map((d) => JSON.stringify(d)).sort(), expected);
    }

    console.log({
      files,
      routesPerFile,
      preset,
      diagnostics: expected.length,
      samplesMs: samples.map(Math.round),
      medianMs: median(samples).toFixed(1),
    });
  });
}

console.log(process.version, process.platform, process.arch, cpus()[0].model);
benchmark(250, 10, 'recommended');
benchmark(250, 10, 'all');
benchmark(3, 750, 'all');
