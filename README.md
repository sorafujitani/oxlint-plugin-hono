# oxlint-plugin-hono

An Oxlint-only plugin for Hono. Catch duplicate routes, mismatched path parameters, missing responses and middleware mistakes with 17 rules and two presets.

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

To enable everything, use `all` instead of `recommended`. To customize a preset, spread its rules:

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

Run `pnpm exec oxlint`. Oxlint's JS plugin API is experimental; this project tests against 1.99.0.

## Rules

Both presets use the same severities. `recommended` enables the first eight; `all` adds nine warnings. Each rule links to its valid and invalid examples in the repository.

| Rule (prefix with `hono/`)                                                      | Level | Presets |
| ------------------------------------------------------------------------------- | ----- | ------- |
| [param-name-mismatch](./src/rules/param-name-mismatch/cases.ts)                 | error | both    |
| [no-duplicate-path-params](./src/rules/no-duplicate-path-params/cases.ts)       | error | both    |
| [no-duplicate-routes](./src/rules/no-duplicate-routes/cases.ts)                 | error | both    |
| [no-multiple-next](./src/rules/no-multiple-next/cases.ts)                       | error | both    |
| [no-unused-context-response](./src/rules/no-unused-context-response/cases.ts)   | error | both    |
| [prefer-http-exception](./src/rules/prefer-http-exception/cases.ts)             | warn  | both    |
| [no-commented-out-route](./src/rules/no-commented-out-route/cases.ts)           | warn  | both    |
| [max-path-name-length](./src/rules/max-path-name-length/cases.ts)               | warn  | both    |
| [route-grouping](./src/rules/route-grouping/cases.ts)                           | warn  | all     |
| [no-process-env](./src/rules/no-process-env/cases.ts)                           | warn  | all     |
| [global-middleware-placement](./src/rules/global-middleware-placement/cases.ts) | warn  | all     |
| [max-return](./src/rules/max-return/cases.ts)                                   | warn  | all     |
| [valid-route-path](./src/rules/valid-route-path/cases.ts)                       | warn  | all     |
| [basepath-variable-name](./src/rules/basepath-variable-name/cases.ts)           | warn  | all     |
| [hono-instance-name](./src/rules/hono-instance-name/cases.ts)                   | warn  | all     |
| [max-chain](./src/rules/max-chain/cases.ts)                                     | warn  | all     |
| [max-lines-in-handler](./src/rules/max-lines-in-handler/cases.ts)               | warn  | all     |

### Options

Pass a single options object after the rule level, as in the example above.

| Rule                                       | Options and defaults                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------------------- |
| max-chain                                  | `max: 8` chained calls                                                              |
| max-lines-in-handler                       | `max: 40`, `skipBlankLines: false`, `skipComments: false`                           |
| max-path-name-length                       | `max: 30` code points per static path segment                                       |
| max-return                                 | `max: 5` return statements per handler                                              |
| basepath-variable-name, hono-instance-name | `prefixes: []`, `suffixes: []`                                                      |
| valid-route-path                           | Optional `mustMatch` and `mustNotMatch` regex strings and a `disallowedWords` array |
| route-grouping                             | `order`: use, all, get, post, put, patch, delete, options, on                       |

With default options, `valid-route-path` has no pattern to enforce and `hono-instance-name` warns once per affected file about the missing convention. Only `basepath-variable-name` emits fixes.

## Development

Each `src/rules/<rule-id>/` directory contains the implementation in `index.ts` and its valid and invalid examples in `cases.ts`. Vite discovers these fixtures for Oxlint’s RuleTester and CLI tests. To run just one rule, use `pnpm exec vitest run test/rules.test.ts -t max-chain`.

- `pnpm check` runs the formatting check, lint, type checking, build and tests.
- `pnpm fmt` formats with Oxfmt. `pnpm lint` runs Oxlint.
- `pnpm test` builds both formats with tsdown, runs Vitest, and installs a test tarball offline from the pnpm store.
- `pnpm test:watch` watches the source rule tests without building the package.
- `pnpm bench` measures the built plugin in fresh Oxlint CLI processes.

See [DESIGN.md](./DESIGN.md) for rule design and verification.

## Origins

The initial implementation adapted rules and examples from [eslint-plugin-hono 1.5.0](https://github.com/ouka-lab/eslint-plugin-hono/tree/849edef82c83f66479ee0c36da58ae0762b091ac). This project evolves independently for Oxlint. It does not run in ESLint or track another plugin’s behavior. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE) for attribution.
