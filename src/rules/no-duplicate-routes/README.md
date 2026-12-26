# `hono/no-duplicate-routes`

Register each method and path only once on the same Hono app. If the first handler returns a response, the second handler cannot run.

## Configuration

Both `recommended` and `all` enable this rule at the `error` level. This rule has no options.

```json
{ "hono/no-duplicate-routes": "error" }
```

## Incorrect

Both routes match `GET /users/42`. A different parameter name does not create a different route.

```ts
const app = new Hono();
app.get('/users/:id', getUser);
app.get('/users/:name', findUserByName);
```

## Correct

Give the lookup by name a separate path.

```ts
const app = new Hono();
app.get('/users/:id', getUser);
app.get('/users/by-name/:name', findUserByName);
```

## What the rule checks

The rule checks earlier registrations in the same file. It accounts for `all()`, `basePath()`, optional parameters and routes that you mount with `route()`.

- An earlier `app.all('/status', handler)` can hide a later `app.get('/status', handler)`.
- The rule skips paths rejected by the shared [`no-unsupported-route-path`](../no-unsupported-route-path/README.md) check. For example, Hono 5 rejects `/files/*/:name?`, so the rule does not flag a later `/files/*` as a duplicate.
- The path `/users/:id?` also matches `/users`. If you register `/users` first, the optional route can still handle `/users/42`.
  The rule reports the optional route only if earlier registrations cover all its paths.
- The rule keeps `/users` and `/users/` separate. With `strict: false`, Hono removes one trailing slash from the request path, not from the registered path. A request for `/users//` can still reach `/users/`.

The rule checks the last handler in a registration. It treats a local function with two or more parameters as middleware. A path without a handler does not register a route.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
