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

The rule follows the second parameter of a function by name. It accepts a call in each branch of an `if` statement when the branches cannot both run.

A loop can repeat a call. The rule reports a call inside a loop even if the loop body contains only one call.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
