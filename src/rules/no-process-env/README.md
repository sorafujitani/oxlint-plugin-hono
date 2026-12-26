# `hono/no-process-env`

Read runtime bindings from `c.env` in Hono handlers. Some runtimes do not provide the Node.js `process` object.

## Configuration

Only `all` enables this rule at the `warn` level. This rule has no options.

```json
{ "hono/no-process-env": "warn" }
```

## Incorrect

The handler reads a value from the Node.js environment.

```ts
app.get('/region', (c) => c.text(process.env.REGION ?? 'unknown'));
```

## Correct

Configure the `REGION` binding in your runtime. Read it from the request context.

```ts
app.get('/region', (c) => c.text(c.env.REGION ?? 'unknown'));
```

## What the rule checks

The rule uses the parameter name `c` to identify a possible handler. It checks nested functions in that handler too.

It ignores a local variable named `process`. It does not check application startup code outside these functions or handlers that use only `ctx`.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
