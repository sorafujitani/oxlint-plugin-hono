# `hono/basepath-variable-name`

Name a Hono instance after the static path in `basePath()`. The name helps you distinguish apps that serve different parts of an API.

## Configuration

Only `all` enables this rule at the `warn` level. The examples use these settings.

```json
{ "hono/basepath-variable-name": ["warn", { "suffixes": ["App"] }] }
```

## Incorrect

The path `/user-settings` gives the name `userSettings`, not `app`.

```ts
const app = new Hono().basePath('/user-settings');
app.get('/', getSettings);
```

## Correct

Rename the variable and its references.

```ts
const userSettings = new Hono().basePath('/user-settings');
userSettings.get('/', getSettings);
```

## Options

The rule converts path words to camel case. It skips dynamic paths, path parameters, wildcards and names that cannot serve as identifiers.

- `prefixes` accepts optional prefixes. The default is `[]`.
- `suffixes` accepts optional suffixes. The default is `[]`.

With `suffixes: ['App']`, both `userSettings` and `userSettingsApp` are valid. To require a suffix on a new instance, see [`hono-instance-name`](../hono-instance-name/README.md).

## Automatic fix

Run `pnpm exec oxlint --fix` to rename the variable and its references. The rule skips the fix for conflicting names and named exports.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
