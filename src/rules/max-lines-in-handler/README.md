# `hono/max-lines-in-handler`

Limit the number of lines in a route handler. Move reusable work into a separate function when the handler mixes several tasks.

## Configuration

Only `all` enables this rule at the `warn` level. The examples use these settings.

```json
{ "hono/max-lines-in-handler": ["warn", { "max": 4 }] }
```

## Incorrect

The handler occupies five lines. The example limit is four.

```ts
app.get('/users/:id', async (c) => {
  const id = c.req.param('id');
  const user = await loadUser(id);
  const profile = publicProfile(user);
  return c.json(profile);
});
```

## Correct

Move the profile lookup into a function. Keep the response in the route handler.

```ts
async function loadProfile(id: string) {
  const user = await loadUser(id);
  return publicProfile(user);
}

app.get('/users/:id', async (c) => {
  const profile = await loadProfile(c.req.param('id'));
  return c.json(profile);
});
```

## Options

The count includes the first and last lines of the function. The rule also checks handlers that a local function declaration or a `const` defines.

| Option           | Default | Effect                                                                          |
| ---------------- | ------- | ------------------------------------------------------------------------------- |
| `max`            | `40`    | Set the maximum number of lines. Use a positive integer.                        |
| `skipBlankLines` | `false` | Set to `true` to exclude empty lines and lines with only spaces or tabs.        |
| `skipComments`   | `false` | Set to `true` to exclude lines with only comments. Lines with code still count. |

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
