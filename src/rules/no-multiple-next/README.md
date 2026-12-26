# `hono/no-multiple-next`

Call `next()` at most once on each execution path through middleware. Hono throws an error if the middleware calls `next()` twice for one request.

## Configuration

Both `recommended` and `all` enable this rule at the `error` level. This rule has no options.

```json
{ "hono/no-multiple-next": "error" }
```

## Incorrect

When the request has a token, the middleware calls `next()` inside the condition and again after it.

```ts
app.use(async (c, next) => {
  if (c.req.header('Authorization')) {
    await next();
  }
  await next();
});
```

## Correct

Return a response if the token is missing. Otherwise, continue to the next handler.

```ts
app.use(async (c, next) => {
  if (!c.req.header('Authorization')) {
    return c.text('Missing token', 401);
  }
  await next();
});
```

## What the rule checks

The rule checks calls to the second parameter of middleware. It ignores a local variable with the same name.
It identifies middleware by the name `next`, common context names in async functions, Hono type annotations or registrations such as `app.use(middleware)`.
It does not resolve TypeScript types.

Calls in mutually exclusive branches are allowed. If `await next()` rejects, the rule also checks the `catch` path. It follows immediately invoked functions and inline `.then()` callbacks, but not arbitrary callbacks or calls through aliases.

A loop can repeat a call. The rule reports a call inside a loop even if the loop body contains only one call.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
