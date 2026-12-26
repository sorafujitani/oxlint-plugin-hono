# `hono/global-middleware-placement`

Register global middleware before the routes that need it. A route can return a response before Hono reaches middleware that you register later.

## Configuration

Only `all` enables this rule at the `warn` level. This rule has no options.

```json
{ "hono/global-middleware-placement": "warn" }
```

## Incorrect

The status handler can return before the logger runs.

```ts
const app = new Hono();
app.get('/status', (c) => c.text('ok'));
app.use('*', logger());
```

## Correct

Register the logger first.

```ts
const app = new Hono();
app.use('*', logger());
app.get('/status', (c) => c.text('ok'));
```

## What the rule checks

The rule tracks each variable that you initialize with `new Hono()`. It checks direct calls such as `app.use(logger())`, `app.use('*', logger())`, and `app.use('/*', logger())`.

A static path such as `'/admin/*'` limits the middleware to that path. If the rule cannot determine a path, it treats the middleware as global.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
