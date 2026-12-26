# `hono/valid-route-path`

Define a naming convention for static route paths. For example, use HTTP methods for actions and nouns for resources.

## Configuration

Only `all` enables this rule at the `warn` level. The examples use these settings.

```json
{ "hono/valid-route-path": ["warn", { "disallowedWords": ["get"] }] }
```

## Incorrect

The example configuration prohibits the word `get`. The segment `getUsers` contains this word.

```ts
app.get('/getUsers', listUsers);
```

## Correct

Remove the action from the path. The HTTP method already specifies it.

```ts
app.get('/users', listUsers);
```

## Options

By default, the rule has no restrictions. Set at least one option to enable a check.

| Option            | Default | Meaning                                                  |
| ----------------- | ------- | -------------------------------------------------------- |
| `mustMatch`       | Not set | The path must match this regular expression.             |
| `mustNotMatch`    | Not set | The path must not match this regular expression.         |
| `disallowedWords` | `[]`    | Static segments must not contain these words or phrases. |

Use strings for regular expressions. For example, `"^/api/"` requires the prefix `/api/` when you use it with `mustMatch`.

The word check ignores case and splits camel case and punctuation. It finds `get` in `getUsers` and `get-users`, but not in `budget` or `:get`.

[All rules](../../../README.md#rules) · [More examples](./cases.ts) · [Implementation](./index.ts)
