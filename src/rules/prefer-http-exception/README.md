# `hono/prefer-http-exception`

Use `HTTPException` to specify an HTTP status. The text of a generic `Error` does not set the response status.

## Configuration

Both `recommended` and `all` enable this rule at the `warn` level. This rule has no options.

```json
{ "hono/prefer-http-exception": "warn" }
```

## Incorrect

The message says `Not Found`, but the error contains no HTTP status.

```ts
app.get('/missing', () => {
  throw new Error('Not Found');
});
```

## Correct

Pass the status and the message to `HTTPException`.

```ts
import { HTTPException } from 'hono/http-exception';

app.get('/missing', () => {
  throw new HTTPException(404, { message: 'Not Found' });
});
```

## What the rule checks

The rule checks `throw new Error(...)` with one static string. It skips local definitions of `Error`. It compares the message with known HTTP error phrases without regard to case.

The rule also checks code outside route handlers. It ignores computed messages and messages such as `Database connection failed`.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
