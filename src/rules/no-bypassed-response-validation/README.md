# `hono/no-bypassed-response-validation`

Hono's [`defineHandler()`](https://hono.dev/docs/helpers/handler) applies the `response` schema to a plain return value before sending it as JSON. In Hono 5.0.5, `c.json()` creates a `Response` that skips this check. Fields the schema would remove can reach the client.

## Configuration

Only the `all` preset enables this rule, at the `warn` level. This rule has no options.

```json
{ "hono/no-bypassed-response-validation": "warn" }
```

## Incorrect

The response includes `extra`.

```ts
import { defineHandler } from 'hono/handler';
import { z } from 'zod';

const schema = z.object({ id: z.string() });
const user = { id: '1', extra: 'internal' };

const getUser = defineHandler({ response: schema })((c) => c.json(user));
```

## Correct

Return the value so the schema can remove `extra` before Hono sends the response.

```ts
import { defineHandler } from 'hono/handler';
import { z } from 'zod';

const schema = z.object({ id: z.string() });
const user = { id: '1', extra: 'internal' };

const getUser = defineHandler({ response: schema })(() => user);
```

## What the rule checks

The rule checks direct returns of `c.json(...)` in the final handler, including expression bodies and `return` statements. It checks the possible results of `?:` and `??`, so `ok ? c.json(user) : user` reports the first branch. It identifies the context by its parameter, so `ctx.json(...)` also counts. It skips redirects, middleware, request validators and the callback passed to `respondWith()`. A direct return of `c.json(...)` in the final handler still skips validation before that callback runs.

The check is local to one file. It recognizes `defineHandler` imported from `hono/handler` and looks for an explicit `response` option in an object literal or a chain of local `const` aliases. It skips the check if it sees a write to `response` through an alias before the factory call. It skips options where a later spread or unknown key could override `response`. It cannot determine the runtime value of a dynamic schema or track indirect changes to options. It does not follow responses through variables or other functions.

There is no automatic fix. Removing `c.json()` can discard a status code or headers.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
