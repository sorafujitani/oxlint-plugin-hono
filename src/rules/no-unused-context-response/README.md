# `hono/no-unused-context-response`

Return the response that a Hono context method creates. A call by itself does not send that response to the client.

## Configuration

Both `recommended` and `all` enable this rule at the `error` level. This rule has no options.

```json
{ "hono/no-unused-context-response": "error" }
```

## Incorrect

The handler creates a JSON response and discards it.

```ts
app.get('/status', (c) => {
  c.json({ ready: true });
});
```

## Correct

Return the JSON response.

```ts
app.get('/status', (c) => {
  return c.json({ ready: true });
});
```

## What the rule checks

The rule checks standalone calls to `json`, `text`, `html`, `redirect`, `body` and `notFound` on a function's first parameter. It skips parameters with an explicit `Request` or `Response` type.

You can also store the response or pass it to another function. The rule does not check whether the code eventually returns a stored response.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
