# `hono/max-return`

Limit the number of explicit `return` statements in a handler. Combine branches when they produce the same type of response.

## Configuration

Only `all` enables this rule at the `warn` level. The examples use these settings.

```json
{ "hono/max-return": ["warn", { "max": 1 }] }
```

## Incorrect

The handler has two return statements. The example limit is one.

```ts
app.get('/greeting', (c) => {
  const name = c.req.query('name');
  if (name) return c.text('Hello, ' + name);
  return c.text('Hello, guest');
});
```

## Correct

Choose the name before you create the response.

```ts
app.get('/greeting', (c) => {
  const name = c.req.query('name') || 'guest';
  return c.text('Hello, ' + name);
});
```

## Options

`max` is a positive integer. The default is `5`. The rule counts each `return` statement in the handler, even if only one branch can run.

A return statement in a nested function does not count. An arrow function with an expression body has no explicit `return` statement.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
