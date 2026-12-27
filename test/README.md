# Checking rule properties

Run `pnpm install --frozen-lockfile` and `pnpm check` at the package root. The regular test suite includes the generated cases in `test/<rule>.test.mjs`. Each case checks the built plugin through Oxlint. A count mismatch prints the source so you can reproduce the failure.

## Metamorphic tests

Use `checkVariants(rule, groups)` when a rewrite should preserve a diagnostic. Each group starts with a reference program followed by variants. The helper compares rule IDs, messages and counts, ignoring source positions and report order. It returns the reference counts so a test can also check that a whole group did not silently stop reporting.

Keep the input assumptions explicit. For example, `query('id') ?? ''` preserves a supplied string, but a missing value changes the response. Test both situations separately.

## Targeted mutations

Run one rule with `node scripts/mutate.mjs <rule>`, using the file name in `test/mutations/` without the extension. To check all mutation suites, run

```sh
for file in test/mutations/*.mjs; do
  name=${file##*/}
  node scripts/mutate.mjs "${name%.mjs}" || exit 1
done
```

The runner tests the original code first. It then changes one expression at a time in an isolated copy, rebuilds the plugin and runs the matching property tests. Each replacement must match exactly once. A diagnostic count mismatch detects a mutation. A surviving mutation fails the run and needs investigation. Build failures and unexpected test errors stop the run.

Each suite targets specific mistakes in the rule or its shared analysis. The result covers only those mutations.

## Lean proofs

Set `HONO_LEAN` to the Lean executable to compare the model outputs with the generated tests. The checks use Lean 4.37.1 and its standard library.

```sh
HONO_LEAN=lean pnpm check
```

To inspect the proof dependencies and model outputs without building the plugin, run

```sh
for file in test/lean/*.lean; do
  lean -DwarningAsError=true "$file" || exit 1
done
```

Each file states its assumptions and prints the axioms used by its proofs. The theorems cover the modeled decisions. The property tests exercise how the TypeScript plugin recognizes these inputs and reports diagnostics. Parsing, binding resolution and Hono's runtime are outside the proof unless a model explicitly covers them.

The mutation and Lean commands run separately from `pnpm check`.
