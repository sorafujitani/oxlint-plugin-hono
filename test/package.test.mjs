import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { test } from 'vitest';
import { workspace, lint } from './oxlint.mjs';

test('packed Oxlint plugin, presets and declarations work in a consumer', () =>
  workspace((root) => {
    const cwd = join(root, 'consumer');
    mkdirSync(cwd);
    const pack = JSON.parse(
      execFileSync('pnpm', ['pack', '--json', '--ignore-scripts', '--pack-destination', cwd], {
        encoding: 'utf8',
      }),
    );
    const outputs = pack.files.map(({ path }) => path).filter((path) => path.startsWith('dist/'));
    assert.deepEqual(outputs.sort(), ['dist/index.d.mts', 'dist/index.mjs']);
    for (const name of ['LICENSE', 'NOTICE', 'README.md']) {
      assert.ok(
        pack.files.some((file) => file.path === name),
        name,
      );
    }
    const { dependencies, devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
    // Stop Node from resolving undeclared imports from the checkout.
    for (const name of Object.keys({ ...dependencies, ...devDependencies })) {
      const dir = join(root, 'node_modules', name);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"exports":{}}');
    }
    writeFileSync(
      join(cwd, 'package.json'),
      JSON.stringify({
        private: true,
        type: 'module',
        dependencies: {
          'oxlint-plugin-hono': 'file:./' + basename(pack.filename),
          oxlint: devDependencies.oxlint,
        },
      }),
    );
    // A frozen install can populate the store without caching registry metadata.
    execFileSync(
      'pnpm',
      [
        'install',
        '--ignore-workspace',
        '--ignore-scripts',
        '--prefer-offline',
        '--no-frozen-lockfile',
      ],
      { cwd },
    );

    const example = join(cwd, 'example');
    mkdirSync(example);
    const path = join(example, 'app.ts');
    const configFile = process.features.typescript ? 'oxlint.config.ts' : 'oxlint.config.mjs';
    for (const key of ['recommended', 'all']) {
      writeFileSync(path, "const wrong = new Hono().basePath('/api');\nwrong.get('/:id/:id', h);");
      writeFileSync(
        join(cwd, configFile),
        `
        import { defineConfig } from 'oxlint';
        import { ${key} } from 'oxlint-plugin-hono';
        export default defineConfig(${key});
      `,
      );
      const check = (fix) =>
        lint(example, 1, fix, { project: cwd, configFile: join(cwd, configFile) });
      const codes = check(false)
        .map((d) => d.code)
        .sort();
      const duplicate = 'hono(no-duplicate-path-params)';
      assert.deepEqual(
        codes,
        key === 'all' ? ['hono(basepath-variable-name)', duplicate] : [duplicate],
      );
      if (key === 'all') {
        assert.deepEqual(
          check(true).map((d) => d.code),
          [duplicate],
        );
        assert.equal(
          readFileSync(path, 'utf8'),
          "const api = new Hono().basePath('/api');\napi.get('/:id/:id', h);",
        );
      }
    }

    writeFileSync(
      join(cwd, 'smoke.mjs'),
      `
      import assert from 'node:assert/strict';
      import plugin, { all, recommended } from 'oxlint-plugin-hono';
      assert.equal(Object.keys(plugin.rules).length, 17);
      assert.equal(Object.keys(recommended.rules).length, 8);
      for (const [id, rule] of Object.entries(plugin.rules)) {
        assert.equal(typeof rule.createOnce, 'function');
        assert.ok(Object.hasOwn(all.rules, 'hono/' + id));
      }
    `,
    );
    execFileSync(process.execPath, ['smoke.mjs'], { cwd });

    writeFileSync(
      join(cwd, 'config.mts'),
      `
      import { defineConfig } from 'oxlint';
      import plugin, { all, recommended } from 'oxlint-plugin-hono';
      const rule = plugin.rules['no-duplicate-routes'].createOnce;
      const level: 'error' = all.rules['hono/no-duplicate-routes'];
      defineConfig(recommended);
      defineConfig(all);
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
      ],
      { cwd, stdio: 'inherit' },
    );
  }));
