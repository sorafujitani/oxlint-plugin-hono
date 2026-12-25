import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { test } from 'vitest';
import { workspace, lint } from './oxlint.mjs';

test('packed plugin supports Oxlint, ESLint, ESM, CJS and TypeScript', () =>
  workspace((cwd) => {
    const pack = JSON.parse(
      execFileSync('pnpm', ['pack', '--json', '--ignore-scripts', '--pack-destination', cwd], {
        encoding: 'utf8',
      }),
    );
    writeFileSync(
      join(cwd, 'package.json'),
      JSON.stringify({
        private: true,
        type: 'module',
        dependencies: { 'oxlint-plugin-hono': 'file:./' + basename(pack.filename) },
      }),
    );
    for (const name of ['LICENSE', 'NOTICE', 'README.md']) {
      assert.ok(
        pack.files.some((file) => file.path === name),
        name,
      );
    }
    execFileSync(
      'pnpm',
      ['install', '--ignore-workspace', '--ignore-scripts', '--offline', '--no-frozen-lockfile'],
      { cwd },
    );
    const blocked = ['eslint', 'eslint-plugin-hono', '@typescript-eslint/utils', 'typescript'];

    // Block fallback to dev dependencies from the parent directory.
    for (const name of blocked) {
      const dir = join(cwd, 'node_modules', name);
      assert.ok(!existsSync(dir), name);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"exports":{}}');
    }
    const example = join(cwd, 'example');
    mkdirSync(example);
    writeFileSync(join(example, 'app.js'), "app.get('/:id/:id', h);");
    for (const key of ['recommended', 'all']) {
      writeFileSync(
        join(cwd, 'oxlint.config.ts'),
        `
      import { defineConfig } from 'oxlint';
      import { ${key} } from 'oxlint-plugin-hono/oxlint';
      export default defineConfig(${key});
    `,
      );
      const findings = lint(example, 1, false, '../oxlint.config.ts');
      assert.ok(findings.some((d) => d.code === 'hono(no-duplicate-path-params)'));
    }

    for (const name of blocked) {
      rmSync(join(cwd, 'node_modules', name), { recursive: true });
    }
    writeFileSync(
      join(cwd, 'smoke.mjs'),
      `
    import assert from 'node:assert/strict';
    import { createRequire } from 'node:module';
    import { Linter } from 'eslint';
    import esm from 'oxlint-plugin-hono';
    const require = createRequire(import.meta.url);
    const cjs = require('oxlint-plugin-hono');
    assert.deepEqual(require('oxlint-plugin-hono/oxlint').all.rules, esm.configs.all.rules);
    for (const plugin of [esm, cjs]) {
      const messages = new Linter().verify("app.get('/:id/:id', h);", plugin.configs.recommended);
      assert.deepEqual(messages.map(m => m.ruleId), ['hono/no-duplicate-path-params']);
    }
  `,
    );
    execFileSync(process.execPath, ['smoke.mjs'], { cwd });

    writeFileSync(
      join(cwd, 'config.mts'),
      `
    import { defineConfig } from 'oxlint';
    import { recommended } from 'oxlint-plugin-hono/oxlint';
    import plugin from 'oxlint-plugin-hono';
    import type { Linter } from 'eslint';
    const preset: Linter.Config = plugin.configs.all;
    defineConfig(recommended);
  `,
    );
    writeFileSync(
      join(cwd, 'config.cts'),
      `
    import hono = require('oxlint-plugin-hono');
    import presets = require('oxlint-plugin-hono/oxlint');
    const name: string = hono.rules['no-duplicate-routes'].name;
    const level: 'error' = presets.all.rules['hono/no-duplicate-routes'];
  `,
    );
    execFileSync(
      process.execPath,
      [
        resolve('node_modules/typescript/bin/tsc'),
        '--ignoreConfig',
        '--noEmit',
        '--strict',
        '--module',
        'nodenext',
        '--target',
        'es2023',
        'config.mts',
        'config.cts',
      ],
      { cwd, stdio: 'inherit' },
    );
  }));
