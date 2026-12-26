# `hono/max-chain`

Limit the number of calls in a Hono method chain. Short chains make it easier to see which routes belong together.

## Configuration

Only `all` enables this rule at the `warn` level. The examples use these settings.

```json
{ "hono/max-chain": ["warn", { "max": 2 }] }
```

## Incorrect

The chain has three calls. The example limit is two.

```ts
const app = new Hono().get('/users', listUsers).post('/users', createUser).get('/teams', listTeams);
```

## Correct

Start a separate statement for the team route.

```ts
const app = new Hono();
app.get('/users', listUsers).post('/users', createUser);
app.get('/teams', listTeams);
```

## Options

`max` is a positive integer. The default is `8`. The rule reports the first call above the limit. The constructor does not count as a method call.

If a typed Hono client uses `typeof app`, separate statements can change the inferred route types. To keep those types, group routes in a subapp and use the return value of `route()`.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
