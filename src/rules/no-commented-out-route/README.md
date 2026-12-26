# `hono/no-commented-out-route`

Remove route registrations that you no longer use. A route in a comment can look like an endpoint that the application still supports.

## Configuration

Both `recommended` and `all` enable this rule at the `warn` level. This rule has no options.

```json
{ "hono/no-commented-out-route": "warn" }
```

## Incorrect

The comment contains a complete route registration.

```ts
// app.get('/health', healthCheck);
app.get('/status', status);
```

## Correct

Keep the active route. If necessary, explain why the route changed.

```ts
// The status endpoint replaces the old health check.
app.get('/status', status);
```

## What the rule checks

The rule checks line comments and block comments. It skips JSDoc comments with an `@example` tag. It looks for code at the start of a comment line, not just an HTTP method or a path.

You can keep a comment such as `// GET /status returns the current service state.`

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
