# oxlint-plugin-hono

This plugin checks Hono applications with Oxlint. It finds duplicate routes, incorrect path parameters, unused responses and repeated calls to `next()`.

## Install the plugin from source

The plugin uses ES modules. Use pnpm 12.30.1 to build the package. For a new setup, use Node.js 24.11 or later in the 24.x series.

| Task              | Node.js version                                                               |
| ----------------- | ----------------------------------------------------------------------------- |
| Build the package | 22.18 or later in the 22.x series, 24.11 or later in the 24.x series, or 26.x |
| Run the plugin    | 22.13.0 or later                                                              |

1. In the plugin repository, install the dependencies:

   ```sh
   pnpm install --frozen-lockfile
   ```

2. Build the package archive:

   ```sh
   pnpm pack
   ```

3. Copy `oxlint-plugin-hono-0.1.0.tgz` to the root of your Hono project.
4. In your Hono project, install Oxlint and the plugin:

   ```sh
   pnpm add -D oxlint@1.99.0 ./oxlint-plugin-hono-0.1.0.tgz
   ```

Oxlint's JavaScript plugin API is experimental. This project tests the plugin with Oxlint 1.99.0.

## Configure Oxlint

### Start with the recommended rules

A preset is a set of rules with a severity level for each rule.
The `recommended` preset enables a subset of the rules. The `all` preset enables every rule.

Select the configuration file for your version of Node.js:

| Node.js       | File                | Command                                       |
| ------------- | ------------------- | --------------------------------------------- |
| 22.18+ or 24+ | `oxlint.config.ts`  | `pnpm exec oxlint`                            |
| 22.13–22.17   | `oxlint.config.mjs` | `pnpm exec oxlint --config oxlint.config.mjs` |

Save this code in the file:

```ts
import { defineConfig } from 'oxlint';
import { recommended } from 'oxlint-plugin-hono';

export default defineConfig(recommended);
```

The examples below use `oxlint.config.ts`. For `oxlint.config.mjs`, add `--config oxlint.config.mjs` to each Oxlint command.

### Check the installation

1. Save this example as `check-hono.ts` in your Hono project:

   ```ts
   import { Hono } from 'hono';

   const app = new Hono();
   app.get('/users/:id/posts/:id', (c) => c.text('ok'));
   ```

2. Run Oxlint:

   ```sh
   pnpm exec oxlint check-hono.ts
   ```

   The path uses `:id` twice. Oxlint reports an error from `hono/no-duplicate-path-params`.

3. Change the path to `/users/:userId/posts/:postId`.
4. Run the same command again. Oxlint no longer reports the duplicate parameter.

### Change the options in a preset

Use `...all.rules` to keep the rules that you do not change.
For each rule that you change, put the options object after the severity level.

```ts
import { defineConfig } from 'oxlint';
import { all } from 'oxlint-plugin-hono';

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

### Enable one rule without a preset

Use this `.oxlintrc.json` file instead of the preset configuration:

```json
{
  "jsPlugins": [{ "name": "hono", "specifier": "oxlint-plugin-hono" }],
  "rules": { "hono/no-duplicate-routes": "error" }
}
```

## Rules

<!-- rules:start -->

The `all` preset enables 17 rules. The `recommended` preset enables 8 of these rules at the same severity levels.

Select a rule name to see valid and invalid examples. Use the `hono/` prefix in your configuration, for example, `hono/max-chain`.

| Rule                                                                            | Severity | In `recommended` |
| ------------------------------------------------------------------------------- | -------- | ---------------- |
| [param-name-mismatch](./src/rules/param-name-mismatch/cases.ts)                 | error    | Yes              |
| [no-duplicate-path-params](./src/rules/no-duplicate-path-params/cases.ts)       | error    | Yes              |
| [no-duplicate-routes](./src/rules/no-duplicate-routes/cases.ts)                 | error    | Yes              |
| [no-multiple-next](./src/rules/no-multiple-next/cases.ts)                       | error    | Yes              |
| [no-unused-context-response](./src/rules/no-unused-context-response/cases.ts)   | error    | Yes              |
| [prefer-http-exception](./src/rules/prefer-http-exception/cases.ts)             | warn     | Yes              |
| [no-commented-out-route](./src/rules/no-commented-out-route/cases.ts)           | warn     | Yes              |
| [max-path-name-length](./src/rules/max-path-name-length/cases.ts)               | warn     | Yes              |
| [route-grouping](./src/rules/route-grouping/cases.ts)                           | warn     | No               |
| [no-process-env](./src/rules/no-process-env/cases.ts)                           | warn     | No               |
| [global-middleware-placement](./src/rules/global-middleware-placement/cases.ts) | warn     | No               |
| [max-return](./src/rules/max-return/cases.ts)                                   | warn     | No               |
| [valid-route-path](./src/rules/valid-route-path/cases.ts)                       | warn     | No               |
| [basepath-variable-name](./src/rules/basepath-variable-name/cases.ts)           | warn     | No               |
| [hono-instance-name](./src/rules/hono-instance-name/cases.ts)                   | warn     | No               |
| [max-chain](./src/rules/max-chain/cases.ts)                                     | warn     | No               |
| [max-lines-in-handler](./src/rules/max-lines-in-handler/cases.ts)               | warn     | No               |

<!-- rules:end -->

### Rule options

| Rule                     | Default settings                                                                  | What the rule checks                                                             |
| ------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `max-chain`              | `max: 8`                                                                          | Number of method calls in a chain                                                |
| `max-lines-in-handler`   | `max: 40`, `skipBlankLines: false`, `skipComments: false`                         | Number of lines in a handler, including blank lines and lines with only comments |
| `max-path-name-length`   | `max: 30`                                                                         | Number of Unicode code points in each static path segment                        |
| `max-return`             | `max: 5`                                                                          | Number of `return` statements in a handler                                       |
| `basepath-variable-name` | `prefixes: []`, `suffixes: []`                                                    | Whether the variable name matches the path in `basePath()`                       |
| `hono-instance-name`     | `prefixes: []`, `suffixes: []`                                                    | Whether the instance name has a required prefix or suffix                        |
| `valid-route-path`       | No patterns or prohibited words                                                   | Whether the path satisfies `mustMatch`, `mustNotMatch` and `disallowedWords`     |
| `route-grouping`         | `order: ['use', 'all', 'get', 'post', 'put', 'patch', 'delete', 'options', 'on']` | Grouping of routes by instance and path, and the order of methods                |

Two rules need options to enforce a naming convention:

- For `hono-instance-name`, specify `prefixes`, `suffixes` or both. Otherwise, the rule warns once per file that declares a Hono instance.
- For `valid-route-path`, specify at least one option. Use regular expression strings for `mustMatch` and `mustNotMatch`. Use an array of strings for `disallowedWords`.

### Apply automatic fixes

Only `basepath-variable-name` can change code. The `all` preset enables this rule. The `recommended` preset does not.

To rename variables and their references, run `pnpm exec oxlint --fix`. The rule skips a rename if it could cause a name conflict.
Other active Oxlint rules can also change files. Review the changes before you commit them.

## Development

Run these commands in the plugin repository.

| Command           | Purpose                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `pnpm check`      | Check generated files, formatting, lint results and types. Build the package and run the tests. |
| `pnpm generate`   | Update the rule imports and the rule table in this file.                                        |
| `pnpm fmt`        | Format files with Oxfmt.                                                                        |
| `pnpm lint`       | Check the source code with Oxlint.                                                              |
| `pnpm typecheck`  | Check types with tsrs.                                                                          |
| `pnpm test`       | Build the package with tsdown and run all tests with Vitest.                                    |
| `pnpm test:watch` | Run the rule tests again after each change. This command does not build the package.            |
| `pnpm bench`      | Measure the time that Oxlint takes to check the test files.                                     |

See [Plugin design](./DESIGN.md) for instructions to add a rule and test a change.
