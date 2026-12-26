# `hono/route-grouping`

Keep routes for each Hono instance together. Within an instance, group routes by path and put the methods in the specified order.

## Configuration

Only `all` enables this rule at the `warn` level. The examples use these settings.

```json
{ "hono/route-grouping": ["warn", { "order": ["get", "post", "delete"] }] }
```

## Incorrect

The route for `/teams` separates two routes for `/users`.

```ts
const app = new Hono();
app.get('/users', listUsers);
app.get('/teams', listTeams);
app.post('/users', createUser);
```

## Correct

Put the two `/users` routes next to each other. Check that the new order does not change which handler receives a request.

```ts
const app = new Hono();
app.get('/users', listUsers);
app.post('/users', createUser);
app.get('/teams', listTeams);
```

## Options

`order` lists method names in the required order. The default is `['use', 'all', 'get', 'post', 'put', 'patch', 'delete', 'options', 'on']`.

A custom list replaces the default. The rule ignores methods outside that list. It checks direct calls on a Hono instance in the same block as its declaration.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
