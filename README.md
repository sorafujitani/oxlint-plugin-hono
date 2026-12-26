# oxlint-plugin-hono

This plugin checks Hono applications with Oxlint. It finds duplicate routes, incorrect path parameters, unused responses and repeated calls to `next()`.

## Install the plugin

Use Node.js 22.13.0 or later. The plugin uses ES modules.
Oxlint's JavaScript plugin API is experimental. This project tests the plugin with Oxlint 1.99.0.

To install a published version from the npm registry, run this command in your Hono project:

```sh
pnpm add -D oxlint@1.99.0 oxlint-plugin-hono
```

If you use npm, run this command instead:

```sh
npm install --save-dev oxlint@1.99.0 oxlint-plugin-hono
```

To test a version before release, [build the package from source](#build-the-package-from-source).

## Configure Oxlint

### Start with the recommended rules

A preset is a set of rules with a severity level for each rule.
Use `hono.recommended` for the recommended Hono rules. Use `hono.all` to enable all Hono rules.

Select the configuration file for your version of Node.js:

| Node.js       | File                | Command                                       |
| ------------- | ------------------- | --------------------------------------------- |
| 22.18+ or 24+ | `oxlint.config.ts`  | `pnpm exec oxlint`                            |
| 22.13–22.17   | `oxlint.config.mjs` | `pnpm exec oxlint --config oxlint.config.mjs` |

Save this code in the file:

```ts
import { defineConfig } from 'oxlint';
import * as hono from 'oxlint-plugin-hono';

export default defineConfig({
  extends: [hono.recommended],
});
```

If you already have an Oxlint configuration, add the `hono` import and include `hono.recommended` in the `extends` array.
The preset registers the plugin and adds rules with the `hono/` prefix. You do not need a separate `jsPlugins` entry.

The examples below use `oxlint.config.ts` and pnpm. For npm, replace `pnpm exec oxlint` with `npx oxlint`. For `oxlint.config.mjs`, add `--config oxlint.config.mjs` to each Oxlint command.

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

Use `rules` to override individual settings. Oxlint keeps the other rules from the preset.
This example uses `hono.all` and sets options for three rules.

```ts
import { defineConfig } from 'oxlint';
import * as hono from 'oxlint-plugin-hono';

export default defineConfig({
  extends: [hono.all],
  rules: {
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

The `all` preset enables 21 rules. The `recommended` preset enables 10 of these rules at the same severity levels.

Select a rule name for instructions, settings and examples. Each guide shows an entry for the `rules` object in your Oxlint configuration.

| Rule                                                                                                                                                | Severity | In `recommended` |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------- |
| [param-name-mismatch](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/param-name-mismatch/README.md)                         | error    | Yes              |
| [no-duplicate-path-params](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-duplicate-path-params/README.md)               | error    | Yes              |
| [no-unsupported-route-path](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-unsupported-route-path/README.md)             | error    | Yes              |
| [no-duplicate-routes](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-duplicate-routes/README.md)                         | error    | Yes              |
| [no-multiple-next](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-multiple-next/README.md)                               | error    | Yes              |
| [no-unused-context-response](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-unused-context-response/README.md)           | error    | Yes              |
| [no-invalid-json-response](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-invalid-json-response/README.md)               | error    | Yes              |
| [prefer-http-exception](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/prefer-http-exception/README.md)                     | warn     | Yes              |
| [no-commented-out-route](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-commented-out-route/README.md)                   | warn     | Yes              |
| [max-path-name-length](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/max-path-name-length/README.md)                       | warn     | Yes              |
| [route-grouping](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/route-grouping/README.md)                                   | warn     | No               |
| [no-process-env](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-process-env/README.md)                                   | warn     | No               |
| [global-middleware-placement](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/global-middleware-placement/README.md)         | warn     | No               |
| [max-return](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/max-return/README.md)                                           | warn     | No               |
| [valid-route-path](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/valid-route-path/README.md)                               | warn     | No               |
| [basepath-variable-name](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/basepath-variable-name/README.md)                   | warn     | No               |
| [hono-instance-name](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/hono-instance-name/README.md)                           | warn     | No               |
| [max-chain](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/max-chain/README.md)                                             | warn     | No               |
| [max-lines-in-handler](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/max-lines-in-handler/README.md)                       | warn     | No               |
| [no-unsafe-handler-html](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-unsafe-handler-html/README.md)                   | warn     | No               |
| [no-bypassed-response-validation](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/src/rules/no-bypassed-response-validation/README.md) | warn     | No               |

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

### Build the package from source

Use pnpm 12.30.1 with Node.js 22.18+ (22.x), 24.11+ (24.x) or 26.x.

1. In the plugin repository, run `pnpm install --frozen-lockfile`.
2. Run `pnpm pack` to build the archive.
3. Copy the archive to your Hono project.
4. In your Hono project, install the archive. Use the file name from step 2 in place of the example below.

   ```sh
   pnpm add -D oxlint@1.99.0 ./oxlint-plugin-hono-0.1.2.tgz
   ```

### Development commands

Run these commands in the plugin repository.

| Command              | Purpose                                                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------- |
| `pnpm check`         | Check generated files, formatting, lint results and types. Build the package and run the tests. |
| `pnpm release:check` | Run all checks and preview the npm package without publishing it.                               |
| `pnpm generate`      | Update the rule imports and the rule table in this file.                                        |
| `pnpm fmt`           | Format files with Oxfmt.                                                                        |
| `pnpm lint`          | Check the source code with Oxlint.                                                              |
| `pnpm typecheck`     | Check types with tsrs.                                                                          |
| `pnpm test`          | Build the package with tsdown and run all tests with Vitest.                                    |
| `pnpm test:watch`    | Run the rule tests again after each change. This command does not build the package.            |
| `pnpm bench`         | Measure the time that Oxlint takes to check the test files.                                     |

See [Plugin design](https://github.com/sorafujitani/oxlint-plugin-hono/blob/main/DESIGN.md) for instructions to add a rule and test a change.
