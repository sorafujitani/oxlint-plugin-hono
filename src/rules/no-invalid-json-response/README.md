# `hono/no-invalid-json-response`

In [Hono 5](https://github.com/honojs/hono/blob/v5.0.5/docs/MIGRATION.md), `c.json()` throws a `TypeError` when `JSON.stringify()` returns `undefined`. Hono 4 returned an empty body in this case.

## Configuration

Both `recommended` and `all` enable this rule at the `error` level. This rule has no options.

```json
{ "hono/no-invalid-json-response": "error" }
```

## Incorrect

```ts
app.get('/user', (c) => c.json(undefined));
```

## Correct

Return the JSON value `null`, or send a 204 response without a body.

```ts
app.get('/user', (c) => c.json(null));
app.delete('/user', (c) => c.body(null, 204));
```

The rule offers no automatic fix because the client may expect a specific status or response body.

## What the rule checks

The rule checks the first argument of `c.json()`. It reports the global `undefined`, `void` expressions, function expressions, arrow functions and calls to the global `Symbol`. It skips unknown values and does not inspect nested properties. For example, `c.json({ name: undefined })` sends `{}`.

The context can have any name. It is the first parameter of a route, middleware or `notFound` handler and the second parameter of an `onError` handler. The rule counts runtime arguments, so a TypeScript `this` parameter does not change these positions. It also recognizes callbacks passed to Hono's `defineHandler()`, `defineHandler(options)()` and `composeHandlers()`, as well as explicit `Context` and Hono handler type names.

The rule uses syntax and local bindings. It cannot verify the origin of every method or type. For `query()` and single-argument route calls such as `app.get(handler)`, it requires a known Hono instance to avoid matching database queries or collection lookups.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
