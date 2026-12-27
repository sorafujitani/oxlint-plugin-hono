# Plugin design

The plugin checks one source file at a time. It does not load the Hono application or run its code.

See the [README](./README.md) for installation instructions, presets and rule options.

## Public API

The package exports one ES module, `oxlint-plugin-hono`. Oxlint loads the default export, which contains the plugin metadata and rule implementations.
Import `recommended` or `all` from the same module in your configuration. Both presets register the plugin as `hono`.

The build generates one JavaScript file and one TypeScript declaration file.

## Rule registration

`src/registry.ts` defines the rule IDs and their severity levels. `allRules` includes every entry in `recommendedRules`.
The presets use the severity levels from the registry.

`pnpm generate` reads the registry and updates two files:

- `src/rules.generated.ts` imports the rule implementations.
- `README.md` lists the rules, severity levels and presets between the `rules:start` and `rules:end` markers.

Do not edit the generated imports or the rule table directly. Run `pnpm generate --check` to check both files without changing them.

## Add a rule

1. Create a directory at `src/rules/<rule-id>/`. Use lowercase words with hyphens for the rule ID.
2. Implement the rule in `index.ts`. Use a named export in camel case. For example, `max-chain` exports `maxChain`.
3. Add valid and invalid examples to `cases.ts` in the same directory. Oxlint must be able to parse each example.
4. Register the rule in `src/registry.ts`. For both presets, add the rule to `recommendedRules`. For `all` only, add it to `allRules`.
5. Write a `README.md` in the rule directory. Explain the problem, the correction and any limits of the check.
6. Run `pnpm generate` to link the guide from the rule table.
7. Update the preset expectations in `test/cli.test.mjs` and the rule counts in `test/package.test.mjs`.
8. If the rule accepts options, document their default values in the [rule options table](./README.md#rule-options).
9. Run `pnpm check`.

### Rule guide examples

Use one JSON block for the rule settings. Include a TypeScript block under each heading: `Incorrect` and `Correct`.
The CLI test runs both examples with the settings from the guide. The incorrect example must produce a report from that rule. The correct example must produce none.

## How rules examine a file

Oxlint gives each rule an abstract syntax tree (AST). The AST represents the source code and the location of each expression.
The plugin uses types from `@oxlint/plugins` for the AST and variable scopes. These imports add no runtime code.

### Shared analysis

The modules in `src/analysis/` share these tasks:

| Module               | Task                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `ast.ts`             | Identify method calls, read static strings and remove type assertions from expressions for analysis. |
| `scope.ts`           | Resolve local constants and string values using lexical scope.                                       |
| `instances.ts`       | Identify Hono instances and follow method chains and aliases to find static base paths.              |
| `routes.ts`          | Identify route methods and find the arguments that contain paths.                                    |
| `handlers.ts`        | Resolve handlers and identify runtime parameters after TypeScript erasure.                           |
| `handler-helpers.ts` | Identify Hono helpers that pass the route context to callbacks.                                      |
| `define-handler.ts`  | Find final handlers and their return values for `defineHandler` imported from `hono/handler`.        |
| `paths.ts`           | Split paths into segments and expand optional parameters.                                            |

Do not require an explicit Hono import. A function can receive an app as an argument. A file can also contain a route in a comment.

The analysis does not follow imports into other files. Runtime functions such as `inspectRoutes(app)` need a live application. They cannot identify the source location of each call.

### State and the handler cache

Oxlint can reuse the visitors that `createOnce` returns. Keep the state for each file separate:

1. Before Oxlint visits the file, read `context.options` and reset the state. Oxlint applies the defaults from `meta.defaultOptions`.
2. Use the call node as the key in the shared `WeakMap` of handlers.
3. After the visit, clear any references to nodes in the rule state.

Do not use a file name or a rule context as the cache key. Oxlint can reuse both for a different syntax tree.

### Route methods and paths

The plugin uses the method constants from `hono/router` and `mergePath` from `hono/utils/url`.
The build includes these functions and constants in the plugin. Users do not need to install a separate copy of Hono for the plugin.

Some rules check fewer methods to avoid false reports. For example, a call to `query()` can refer to a database.

For `app.on(method, path, handler)`, the second argument gives the path. Other route methods take the path first.

The plugin handles three path operations locally:

- **Split paths.** Keep `/` inside a parameter pattern. For example, `/:id{x/y}/@4` contains the pattern `x/y` and the literal segment `@4`.
- **Read parameter names.** Include parameters from static base paths. The segments `:id`, `:id?` and `:id{[0-9]+}?` have the same name. Do not compile regular expressions from route paths. An incomplete pattern must not stop the check.
- **Expand optional parameters.** For `/users/:id?`, check both `/users` and `/users/:id`. Hono 5 does not export its helper for this operation.

### Duplicate routes

`no-duplicate-routes` keeps a table of routes in registration order. Calls to `basePath()` share the table of the original app.

For each path, the rule checks the specified method and `ALL`. Keep trailing slashes in registration keys. Hono applies `strict: false` to the request path, not the registration. For an optional route, the rule reports the earliest match only if earlier registrations cover every path. Middleware does not prevent a later handler from using the same path.

When `app.route()` mounts another app, the rule compares its routes only with registrations that precede the mount. This limit also applies when both apps share a table.

### Automatic fixes

`basepath-variable-name` changes a declaration and its references together. It skips a rename if the new name could refer to a different variable.
Two fixes in the same pass must not introduce a name conflict in overlapping scopes.

## Verify a change

Run `pnpm check` before you submit a change. The command checks the generated files, formatting, lint results and types. It then builds the package and runs these tests:

| Test file                  | What the test checks                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------- |
| `test/rules.test.ts`       | Valid and invalid examples, messages, source locations and the exact text after each fix              |
| `test/cli.test.mjs`        | Rule options for each file, both presets, severity levels, route order, fixes and state between files |
| `test/properties.test.mjs` | Generated inputs for type assertions and comment lengths, and routing checks against Hono             |
| `test/package.test.mjs`    | Installation from a local archive, both presets, a fix, ES module imports and TypeScript declarations |

Vite finds the `cases.ts` files for the rule tests and the command-line tests. To test one rule, run `pnpm exec vitest run test/rules.test.ts -t max-chain`. Replace `max-chain` with the rule ID.

`RuleTester` counts columns from 0. The Oxlint command-line interface (CLI) counts columns from 1 in its JSON output.

The package test installs the archive in a separate project. The first run can require network access to get package metadata. The test uses the TypeScript compiler to check the declarations that the project imports.

[Continuous integration](./.github/workflows/ci.yml) runs `pnpm install --frozen-lockfile` and `pnpm check` on Node.js 22, 24 and 26. It runs for pull requests and pushes to `main`. It also tests the package on Node.js 22.13.0 with a JavaScript configuration file.

## Measure performance

Run `pnpm bench` separately from `pnpm check`. Each run starts a new Oxlint process with one thread.
The benchmark runs each test case once before it measures eight runs. It checks that the results agree and reports the median time, including CLI startup.
The benchmark does not determine whether a release can proceed.
