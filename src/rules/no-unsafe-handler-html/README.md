# `hono/no-unsafe-handler-html`

By default, Hono's [`defineHandler()`](https://hono.dev/docs/helpers/handler) sends a returned string as HTML without escaping it. If a visitor supplies `<b>hello</b>` as the search term, the browser displays **hello** in bold.

## Configuration

Only the `all` preset enables this rule, at the `warn` level. This rule has no options.

```json
{ "hono/no-unsafe-handler-html": "warn" }
```

## Incorrect

```ts
import { defineHandler } from 'hono/handler';

app.get(
  '/search',
  defineHandler((c) => c.req.query('q')),
);
```

## Correct

Return a plain text response to display the tags literally.

```ts
import { defineHandler } from 'hono/handler';

app.get(
  '/search',
  defineHandler((c) => c.text(c.req.query('q') ?? '')),
);
```

## What the rule checks

The rule checks the final handler passed to `defineHandler` from `hono/handler`, including named and namespace imports. It reports direct returns of `c.req.query(key)`, `c.req.param(key)` and `c.req.header(key)` when the key is a nonempty string literal or a template without substitutions. The key can also be a local `const` initialized with either form. Calling these methods without a key returns an object.

The rule also checks a destructured request such as `({ req }) => req.header('name')`. It follows both branches of a conditional expression and the values on either side of `??`. A fallback such as `c.req.query('q') ?? ''` leaves a supplied string unchanged. Use `c.text()` to send it as plain text.

The rule skips response schemas, unknown options and handlers used only with `respondWith()`. A handler can still send HTML if another route uses the original handler directly.

The check is local to one file. It follows simple aliases of the helper and handlers, including a stored `defineHandler(options)` factory. It does not trace request values through variables, string interpolation or other functions. It cannot reliably determine the response type if options are mutated indirectly or execution order differs from source order.

There is no automatic fix. Choosing a response type can change the API, including what happens when a value is missing.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
