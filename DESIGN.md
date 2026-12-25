# Compatibility and performance contract

## Baseline

Use the published `eslint-plugin-hono@1.5.0` as the oracle, not a similarly named fork. At the initial check, npm `latest`, its `gitHead` and the default branch of [ouka-lab/eslint-plugin-hono](https://github.com/ouka-lab/eslint-plugin-hono/tree/849edef82c83f66479ee0c36da58ae0762b091ac) all resolved to `849edef82c83f66479ee0c36da58ae0762b091ac`. There was no unpublished delta. Pin the npm artifact in the lockfile and take the rules and RuleTester cases from that revision. Keep Kanon's MIT notice, plus Hono's notice for the ported URL logic. Do not silently pick up changes from HEAD.

## Public contract

- Keep the default plugin export (ESM import and direct CommonJS require), corresponding TypeScript declarations, `rules`, and ESLint flat `configs.recommended` and `configs.all` including their `plugins.hono` self-reference. Package identity and version describe this distribution. Oxlint registers it as `hono` via `jsPlugins`; reuse the same presets' `rules` rather than feeding ESLint's plugin objects to Oxlint.
- Preserve all 17 `hono/*` IDs, the recommended eight (five errors, three warnings), all severities, rule names, documentation links, messages, JSON schemas and defaults. Keep existing behavior even where the upstream heuristics are incomplete. `route-grouping` and `basepath-variable-name` declare `fixable`, but only the latter emits fixes; no rule offers suggestions in 1.5.0.
- Compare implementations **within each engine**. ESLint and Oxlint differ in parsing, validation, code paths, location units and exposed fields. An engine limitation shared with the baseline is not a port regression; record it separately. No type checking, cross-file resolution or new Hono semantics.

## Execution model

Use Oxlint's `createOnce` for stable visitors and the official `@oxlint/plugins` adapter for ESLint. Read options and source-dependent data only during file processing. Reset mutable state on entry; release AST references on exit. Never assume the context or source wrapper uniquely identifies a file. Share pure resolution by AST node identity with weak keys, not by filename or identifier text. Do not filter files by imports: aliases, injected apps, comments and method shapes matter. Avoid loading ESLint, TypeScript, or the reference plugin at runtime.

Index duplicate routes by normalized path and method, retaining registration order. A lookup must choose the earliest matching specific or ALL entry across **all** optional expansions, ignore middleware as a blocker, preserve strictness and shared base paths, and compare mounted routes only against the pre-mount snapshot. Keep ordered entries for subsequent mounts. This trades linear extra storage for avoiding a scan and re-normalization of every preceding route per registration.

## Acceptance gates

1. Run the complete pinned valid/invalid RuleTester suite. Compare exported metadata, option schemas, defaults and both config maps against npm, not handwritten snapshots.
2. Replay the corpus with its options in ESLint and Oxlint. Require equal diagnostics per file and rule (including severity, text, spans, multiplicity and, where exposed, message IDs, fix ranges/text and suggestions). Reject parse errors or silent plugin-loading failures. Check corrected text, clean files, interleaved configurations, scope shadowing, aliases, no-import cases and route ordering/mount edge cases. Exercise combined presets as well as individual rules.
3. Build and type-check. Install the actual npm tarball in a clean local consumer and verify both entry points and both linters. Oxlint alone must not need an ESLint toolchain.
4. Benchmark the npm reference and the built plugin with the same Oxlint binary, rules, corpus, threads and output. Warm up, alternate order, compare repeated wall-clock medians and check equal findings. Separate typical workloads from route-heavy stress tests; report the environment and any regressions. Timing is not a correctness gate.

## Validation record

Tested locally on Apple M3 Pro (macOS arm64), Node 26.15.1, pnpm 12.30.1, Vitest 5.1.2, Vite 8.4.6, Oxlint 1.99.0, ESLint 10.17.0, TypeScript 6.0.3 and typescript-eslint 8.77.0. The published reference imports `@typescript-eslint/utils` without declaring it. A pnpm package extension supplies it only to that version of the reference. The port's only runtime dependency is `@oxlint/plugins`.

- The upstream RuleTester cases, extracted into per-rule fixtures, passed (230 valid, 184 invalid). The differential runner uses those 414 inputs three ways (individual options, recommended, all), plus 11 cases exercising ordering, shared handlers, clean files and changed settings. ESLint matched on all 1,253, including fix objects and corrected output. Before the pnpm migration, an additional local ESLint 9.39.5 run matched the reference diagnostics on the 1,242 corpus/config pairs. The main suite also checks rejection of invalid ESLint options and separate registrations under two ESLint aliases.
- Oxlint matched the npm reference on 1,253 files, 674 diagnostics and 48 files changed by `--fix`. For one upstream `no-process-env` example (three configurations), Oxlint rejects `await` in a non-async function before running plugins. Only the Oxlint replay inserts `async` for both implementations. ESLint tests the original. The CLI does not expose ESLint message IDs or suggestion objects; compare the JSON diagnostics it does expose and the actual fixed files.
- The tarball smoke test installs without ESLint or TypeScript, blocks fallback resolution of those tools during Oxlint runs, then uses the development toolchain to check ESLint and type declarations. The separate `/oxlint` export contains only plain preset objects. The root plugin reports this package's name and version; each rule adds `createOnce`. The ESLint adapter gets an independent copy per registration to prevent a second alias from replacing the first context.

### CLI measurements

Run `pnpm bench` to repeat the comparison.

Each generated file contains the indicated number of distinct routes and one extra duplicate. Both implementations report identical findings on every run. One warmup per variant, then eight alternating runs per variant, one thread, fresh CLI process per run. Wall time includes startup, parsing and JSON output processing, not fixture generation or config writes.

| Files × distinct routes | Preset      | npm reference median | Port median | Ratio |
| ----------------------- | ----------- | -------------------: | ----------: | ----: |
| 250 × 10                | recommended |             183.3 ms |    133.1 ms | 1.38× |
| 250 × 10                | all         |             197.0 ms |    145.0 ms | 1.36× |
| 3 × 750                 | all         |             323.1 ms |    121.7 ms | 2.65× |

These are synthetic workloads, not a prediction for a particular application. No claims about multi-thread scaling, editor sessions, memory use, other runtime versions or equivalence on every possible AST. Re-run the suite and benchmarks before changing the pinned baseline.
