# `hono/no-unsupported-route-path`

In Hono 5.0.5, one unsupported path can make the first request fail with `Fatal error`, even if the request targets another route.

## Configuration

Both `recommended` and `all` enable this rule at the `error` level. This rule has no options.

```json
{ "hono/no-unsupported-route-path": "error" }
```

## Incorrect

An optional parameter cannot immediately follow a wildcard. Both `*` and `x*` end in a wildcard. Hono also reserves the parameter name `__proto__`.

```ts
app.get('/files/*/:name?', h);
app.on('GET', ['/health', '/files/x*/:name?'], h);
app.get('/users/:__proto__', h);
```

## Correct

Make the parameter required or remove the wildcard. Rename the reserved parameter and update any references in the handler.

```ts
app.get('/files/*/:name', h);
app.on('GET', ['/health', '/files/:name?'], h);
app.get('/users/:id', h);
```

## What the rule checks

The rule checks static paths passed to HTTP methods, `all()`, `use()` and `on()`. It follows local `const` aliases of string literals and templates without substitutions. Reusing the same unsupported path reports its definition once. It includes a known `basePath()` prefix and reports a problem in a shared prefix once at its definition. For `on()`, it checks individual array elements, including array spreads and local `const` arrays with a single use.

The rule recognizes a handler immediately chained after a path, as in `app.get('/files/*/:name?').get(c => c.text('ok'))`. It does not track the current path across statements, evaluate dynamic paths or compose paths across sub-apps with `route()`.

The check follows Hono 5.0.5's default router. Hono expands optional parameters only when the whole path ends in `?`. It also rejects `/:__proto__` followed by punctuation such as `-`, but allows `/:__proto__id`. A path that only one router rejects may still work through another router.

The rule offers no automatic fix. For naming conventions, see [`valid-route-path`](../valid-route-path/README.md).

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
