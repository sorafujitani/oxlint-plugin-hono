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
- The path `/users/:id?` also matches `/users`.
- With `strict: false`, the rule treats `/users` and `/users/` as the same path.

The rule treats an inline function with two or more parameters as middleware. It does not assume that this function ends the request.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
