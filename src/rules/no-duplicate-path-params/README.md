# `hono/no-duplicate-path-params`

Use a different name for each parameter in a route path. A repeated name makes it unclear which value the handler needs.

## Configuration

Both `recommended` and `all` enable this rule at the `error` level. This rule has no options.

```json
{ "hono/no-duplicate-path-params": "error" }
```

## Incorrect

The path uses `:id` for both the user and the post.

```ts
app.get('/users/:id/posts/:id', (c) => c.text(c.req.param('id')));
```

## Correct

Name each parameter after the resource it identifies. Use the same names in the handler.

```ts
app.get('/users/:userId/posts/:postId', (c) => {
  const { userId, postId } = c.req.param();
  return c.json({ userId, postId });
});
```

## What the rule checks

An optional marker or a pattern does not change the parameter name. For example, `:id`, `:id?` and `:id{[0-9]+}?` all declare `id`.

The rule includes parameters from a static `basePath()`. For example, the base path `/org/:id` and the route `/users/:id` declare `id` twice.

The rule checks static paths, including arrays of paths in `app.on()`. It reports each repeated name once per path.

See also [`param-name-mismatch`](../param-name-mismatch/README.md) for checks on `c.req.param()`.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
