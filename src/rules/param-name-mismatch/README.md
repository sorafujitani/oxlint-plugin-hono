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

The rule checks the first parameter of inline functions, local function declarations and handlers stored in local constants. Its name does not have to be `c`. The rule recognizes `defineHandler(fn)`, `defineHandler(options)(fn)` and `composeHandlers(...handlers)` from [Hono's handler helper](https://hono.dev/docs/helpers/handler). It skips validators in the options.

Each registration is checked separately. Only the second route below produces a report.

```ts
import { defineHandler } from 'hono/handler';

const getPost = defineHandler((c) => c.text(c.req.param('postId')));
app.get('/posts/:postId', getPost);
app.get('/archive/:id', getPost);
```

For a single `app.on()` call, the rule reads the paths from the second argument. The handler can use a parameter from any of these paths.

The rule includes parameters from a static `basePath()`. For example, with `app.basePath('/org/:org')`, a handler for `/users` can read `c.req.param('org')`.

The rule skips dynamic names, dynamic paths and calls to `c.req.param()` without an argument. It skips reassigned function declarations and does not follow a handler into another file.

See also [`no-duplicate-path-params`](../no-duplicate-path-params/README.md) for repeated names in a path.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
