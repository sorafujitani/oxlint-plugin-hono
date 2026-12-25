# Oxlint plugin design

## Scope

This is a JavaScript plugin for Oxlint. The root export contains plugin metadata and 17 rules. The `/oxlint` entry point exports plain `recommended` and `all` configurations that register the plugin as `hono`. Both ESM and CommonJS entry points are distributed with declarations. Use [README.md](./README.md) for rule levels, defaults and configuration.

The initial source and fixtures were adapted from [eslint-plugin-hono 1.5.0](https://github.com/ouka-lab/eslint-plugin-hono/tree/849edef82c83f66479ee0c36da58ae0762b091ac). That revision documents provenance, not a compatibility target. Changes are evaluated against this project's examples, documented options and behavior in Oxlint. The notices in LICENSE and NOTICE apply to the adapted code and Hono URL logic.

## Execution

- Each rule implements Oxlint's `createOnce` and uses the AST and scope types from `@oxlint/plugins`. These are type imports, not runtime adapters. Options are read per file. Mutable state is reset before traversal and retained node references are cleared after traversal.
- The handler rules share resolution by call-node identity using weak keys. A file name or a reusable context is not a cache key. Do not require a Hono import: injected apps and commented routes can be meaningful without one.
- Analysis is local to a file. It does not resolve other modules or require type checking. Rule-specific heuristics distinguish method calls, handlers and static paths; their supported forms need not be identical.
- Duplicate route lookup uses the earliest matching registration across specific methods, ALL and optional path expansions. Middleware does not block later handlers. Base paths share a table. Mounts compare against only the registrations present before the mount, even if both apps share that table.
- `basepath-variable-name` offers a rename only when references can be updated safely. Overlapping scope edits cannot introduce two colliding bindings in the same fix pass.

## Verification

Run `pnpm check` before submitting changes. Keep examples in `src/rules/<id>/cases.ts` next to the implementation. Test inputs must parse directly in Oxlint.

1. Vitest runs `oxlint/plugins-dev` RuleTester on each rule. Check valid examples, expected diagnostics, message data, locations and exact fixes. RuleTester columns are zero-based.
2. The CLI suite tests the built plugin with file-specific overrides and both presets. Check severity, counts, corrected files, route ordering, diagnostic spans and state isolation. CLI JSON displays one-based columns.
3. The package test installs a local tarball with Oxlint, exercises both presets and a fix, and verifies both module formats and their TypeScript declarations.
4. `pnpm bench` times the built plugin on generated workloads with one thread, one warmup and eight measured runs. It checks stable diagnostics and reports the median including CLI startup. These timings are not a release gate.
