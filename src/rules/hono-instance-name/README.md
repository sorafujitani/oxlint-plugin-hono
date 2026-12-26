# `hono/hono-instance-name`

Use a consistent prefix or suffix for variables that hold new Hono instances. This helps readers distinguish an app from a collection of data.

## Configuration

Only `all` enables this rule at the `warn` level. The examples use these settings.

```json
{ "hono/hono-instance-name": ["warn", { "suffixes": ["App"] }] }
```

## Incorrect

The example configuration requires the suffix `App`. The name `users` does not have that suffix.

```ts
const users = new Hono();
```

## Correct

Add the required suffix.

```ts
const usersApp = new Hono();
```

## Options

- `prefixes` lists the permitted prefixes. The default is `[]`.
- `suffixes` lists the permitted suffixes. The default is `[]`.

If you specify both lists, the name must match one entry from each list. A prefix such as `api` matches `apiUsers` but not `apiculture`.

If both lists are empty, the rule warns once per file that declares a Hono instance. It does not choose a convention for you.

See [`basepath-variable-name`](../basepath-variable-name/README.md) for names that depend on a base path.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
