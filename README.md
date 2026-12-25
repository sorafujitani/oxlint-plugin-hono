# oxlint-plugin-hono

The 17 rules and two presets from [eslint-plugin-hono 1.5.0](https://github.com/ouka-lab/eslint-plugin-hono/tree/849edef82c83f66479ee0c36da58ae0762b091ac), adapted for Oxlint. Same `hono/*` rule IDs and options, with an ESLint flat-config entry point. This is an independent port.

## Try it locally

Use Node.js 22.13+ and pnpm 12.30.1. From this checkout, run `pnpm install --frozen-lockfile` and `pnpm pack`. In the consuming project, install the resulting tarball with Oxlint:

```sh
pnpm add -D oxlint@1.99.0 ./oxlint-plugin-hono-0.1.0.tgz
```

### Oxlint

In `oxlint.config.ts`:

```ts
import { defineConfig } from 'oxlint';
import { recommended } from 'oxlint-plugin-hono/oxlint';

export default defineConfig(recommended);
```

To enable everything, use `all` instead of `recommended`. The preset entry point does not import ESLint or TypeScript. To customize a preset, spread its rules:

```ts
import { defineConfig } from 'oxlint';
import { all } from 'oxlint-plugin-hono/oxlint';

export default defineConfig({
  ...all,
  rules: {
    ...all.rules,
    'hono/max-chain': ['warn', { max: 5 }],
    'hono/hono-instance-name': ['warn', { suffixes: ['App'] }],
    'hono/valid-route-path': ['warn', { disallowedWords: ['get'] }],
  },
});
```

Or register individual rules in `.oxlintrc.json`:

```json
{
  "jsPlugins": [{ "name": "hono", "specifier": "oxlint-plugin-hono" }],
  "rules": { "hono/no-duplicate-routes": "error" }
}
```

Run `pnpm exec oxlint`. Oxlint's JS plugin API is experimental; this project tests against 1.99.0. Do not load both implementations under the same namespace.

### ESLint

Use ESLint 9 or 10. Install `@typescript-eslint/utils@8` for the root export's TypeScript declarations. For TypeScript sources also configure a TypeScript parser as usual. In `eslint.config.mjs`:

```js
import hono from 'oxlint-plugin-hono';

export default [hono.configs.recommended];
```

CommonJS: `const hono = require('oxlint-plugin-hono')`. The root export has the same config shape as the original ESLint plugin; use the `/oxlint` presets for Oxlint.

## Rules

Both presets use the same severities. `recommended` enables the first eight; `all` adds nine warnings.

| Rule (prefix with `hono/`)  | Level | Presets |
| --------------------------- | ----- | ------- |
| param-name-mismatch         | error | both    |
| no-duplicate-path-params    | error | both    |
| no-duplicate-routes         | error | both    |
| no-multiple-next            | error | both    |
| no-unused-context-response  | error | both    |
| prefer-http-exception       | warn  | both    |
| no-commented-out-route      | warn  | both    |
| max-path-name-length        | warn  | both    |
| route-grouping              | warn  | all     |
| no-process-env              | warn  | all     |
| global-middleware-placement | warn  | all     |
| max-return                  | warn  | all     |
| valid-route-path            | warn  | all     |
| basepath-variable-name      | warn  | all     |
| hono-instance-name          | warn  | all     |
| max-chain                   | warn  | all     |
| max-lines-in-handler        | warn  | all     |

See the [pinned rule documentation](https://github.com/ouka-lab/eslint-plugin-hono/tree/849edef82c83f66479ee0c36da58ae0762b091ac/docs/rules) for options and examples. With default options, `valid-route-path` has no pattern to enforce and `hono-instance-name` warns once per affected file about the missing convention. Only `basepath-variable-name` emits fixes.

## Development

Each `src/rules/<rule-id>/` directory contains the implementation in `index.ts` and its valid and invalid examples in `cases.ts`. Vite discovers these fixtures for both ESLint RuleTester and the differential suite. To run just one rule, use `pnpm exec vitest run test/rules.test.ts -t max-chain`.

- `pnpm check` runs the formatting check, lint, type checking, build and tests.
- `pnpm fmt` formats with Oxfmt. `pnpm lint` runs Oxlint.
- `pnpm test` builds both formats with tsdown, runs Vitest, and installs a test tarball offline from the pnpm store.
- `pnpm test:watch` watches the source rule tests without building the package.
- `pnpm bench` compares both implementations in the same Oxlint CLI.

TypeScript stays on 6.0.3 because the current typescript-eslint parser requires TypeScript below 6.1.

See [DESIGN.md](./DESIGN.md) for the compatibility contract, results and limitations. Adapted from Kanon's MIT-licensed eslint-plugin-hono; see [LICENSE](./LICENSE) and [NOTICE](./NOTICE).
