# `hono/max-path-name-length`

Limit the length of each static segment in a route path. A slash separates two segments, so the limit does not apply to the full path.

## Configuration

Both `recommended` and `all` enable this rule at the `warn` level. The examples use these settings.

```json
{ "hono/max-path-name-length": ["warn", { "max": 10 }] }
```

## Incorrect

With the limit set to 10, `preferences` has one character too many.

```ts
app.get('/users/:userId/preferences', getPreferences);
```

## Correct

Use a shorter segment. If you change an existing URL, update the clients that use it.

```ts
app.get('/users/:userId/settings', getPreferences);
```

## Options

`max` is a positive integer. The default is `30` Unicode code points per segment. The rule ignores parameter segments such as `:userId` and `:id{[0-9]+}`.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
