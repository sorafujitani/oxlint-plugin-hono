# `hono/param-name-mismatch`

Use a parameter name from the route path when you call `c.req.param(name)`. A different name does not retrieve the value from that path.

## Configuration

Both `recommended` and `all` enable this rule at the `error` level. This rule has no options.

```json
{ "hono/param-name-mismatch": "error" }
```

## Incorrect

The handler asks for `id`, but the path declares `postId`.

```ts
app.get('/posts/:postId', (c) => c.text(c.req.param('id')));
```

## Correct

Use `postId` in the handler.

```ts
app.get('/posts/:postId', (c) => c.text(c.req.param('postId')));
```

## What the rule checks

The rule checks the first parameter of an inline handler. Its name does not have to be `c`. For `app.on()`, the rule reads the paths from the second argument. A shared handler can use a parameter from any of these paths.

The rule includes parameters from a static `basePath()`. For example, with `app.basePath('/org/:org')`, a handler for `/users` can read `c.req.param('org')`.

The rule skips dynamic names, dynamic paths and calls to `c.req.param()` without an argument. It does not follow a handler into another file.

See also [`no-duplicate-path-params`](../no-duplicate-path-params/README.md) for repeated names in a path.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
