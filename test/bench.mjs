import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import upstream from 'eslint-plugin-hono';
import { candidate, config, lint, reference, workspace } from './oxlint.mjs';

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

    const samples = [[], []];
    let expected;
    for (let pass = 0; pass <= runs; pass++) {
      for (const index of pass % 2 ? [1, 0] : [0, 1]) {
        config(cwd, [reference, candidate][index], { rules: upstream.configs[preset].rules });
        const start = performance.now();
        const findings = lint(cwd, files);
        const elapsed = performance.now() - start;
        const result = findings.map((d) => JSON.stringify(d)).sort();
        assert.ok(result.length >= files);
        expected ??= result;
        assert.deepEqual(result, expected);
        if (pass > 0) samples[index].push(elapsed);
      }
    }
    const [baseline, port] = samples.map(median);
    console.log({
      files,
      routesPerFile,
      preset,
      diagnostics: expected.length,
      samplesMs: samples.map((times) => times.map(Math.round)),
      baselineMs: baseline.toFixed(1),
      portMs: port.toFixed(1),
      speedup: (baseline / port).toFixed(2),
    });
  });
}

console.log(process.version, process.platform, process.arch, cpus()[0].model);
benchmark(250, 10, 'recommended');
benchmark(250, 10, 'all');
benchmark(3, 750, 'all');
