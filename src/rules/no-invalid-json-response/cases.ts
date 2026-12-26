import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    "app.get('/', c => c.json(null));",
    "app.get('/', c => c.json({ name: undefined }));",
    'const cache = new Map(); const parse = res => res.json(undefined); cache.get(parse);',
    'const parse = res => res.json(undefined); new Set().delete(parse);',
    "let h = client => client.json(undefined); h = c => c.json(1); app.get('/', h);",
    "function h(client) { return client.json(undefined); } h = other; app.get('/', h);",
    "const router = { get(url, cb) { cb(new Response()); } }; router.get('/', r => r.json(undefined));",
    'app.onError((err, c) => err.json(undefined));',
    "app.get('/', (c, next) => next.json(undefined));",
    "db.query('select 1', row => row.json(undefined));",
    "app.get('/', c => c[method](undefined));",
    "app.get('/', c => { function f(Symbol) { return c.json(Symbol()); } });",
    "app.get('/', c => c.json([Symbol(), () => 1]));",
    "app.get('/', c => c.json(value));",
    "app.get('/', c => c.json(getValue()));",
    "app.get('/', c => c.json(ok ? undefined : 1));",
    "app.get('/', c => c.json('ok', undefined));",
    "app.get('/', c => c.json(...args));",
    "app.get('/', c => c.req.json(undefined));",
    "app.get('/', c => other.json(undefined));",
    "app.get('/', c => { const c2 = other; return c2.json(Symbol()); });",
    "app.get('/', c => { { const c = other; return c.json(undefined); } });",
    "app.get('/', c => { c = other; return c.json(undefined); });",
    "app.get('/', c => list.map(c => c.json(undefined)));",
    "app.get('/', (req: Request) => req.json(undefined));",
    'function send(c) { return c.json(undefined); }',
    'function send(client: Client) { return client.json(Symbol()); }',
    "function route(undefined) { app.get('/', c => c.json(undefined)); }",
    "app.get('/', c => { const Symbol = () => 1; return c.json(Symbol()); });",
    "import { Symbol } from './other'; app.get('/', c => c.json(Symbol()));",
    "app.get('/', c => c.json(other.Symbol()));",
  ],
  invalid: [
    {
      code: 'const send: Handler = c => c.json(undefined);',
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: 'const handle: ErrorHandler = (err, c) => c.json(undefined);',
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "app.get('/', c => c.json(undefined));",
      errors: [
        {
          messageId: 'invalidJsonResponse',
          line: 1,
          column: 25,
          endColumn: 34,
          data: { name: 'c' },
        },
      ],
    },
    {
      code: "app.get('/', ctx => ctx.json(void 0, 200));",
      errors: [{ messageId: 'invalidJsonResponse', data: { name: 'ctx' } }],
    },
    {
      code: "app.on('GET', '/', c => c.json(function () {}));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "app.post('/', c => c.json(() => 'ok'));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "app.get('/', c => c.json(Symbol()));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "const h = c => (c as Context).json((Symbol('x') as unknown)!); app.get('/', h);",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: 'function h(c: Context) { return c.json(undefined as any); }',
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: 'app.use(async (c, next) => { await next(); return c.json(void log()); });',
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "app.get('/', c => c.json(Symbol?.()));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "import type { Symbol } from './types'; app.get('/', c => c.json(Symbol()));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "type Symbol = string; app.get('/', c => c.json(Symbol()));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "interface Symbol {} app.get('/', c => c.json(Symbol()));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "function register<Symbol>() { app.get('/', c => c.json(Symbol())); }",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "import type { Context as C } from 'hono'; app.get('/', (c: C) => c.json(undefined));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: 'app.notFound(c => c.json(undefined));',
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: 'app.onError((err, c) => c.json(undefined));',
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "const h = c => c.json!(undefined); app.get('/', h as Handler);",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "new Hono().query('/', c => c['json'](undefined));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: 'const app = new Hono(); app.get(c => c.json(undefined));',
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: "app.get('/', ...factory.createHandlers(c => c.json(undefined)));",
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
    {
      code: 'app.use(factory.createMiddleware(c => c.json(undefined)));',
      errors: [{ messageId: 'invalidJsonResponse' }],
    },
  ],
} satisfies RuleTester.TestCases;
