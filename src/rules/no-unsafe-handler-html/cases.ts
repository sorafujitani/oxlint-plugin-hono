import type { RuleTester } from 'oxlint/plugins-dev';

const helper = "import { defineHandler } from 'hono/handler';\n";
const error = { messageId: 'unsafeHandlerHtml' };

function invalid(code: string) {
  return { code, errors: [error] };
}

export default {
  valid: [
    helper + "defineHandler(({req}) => { req = other; return req.header('name'); });",
    helper + "defineHandler(({req}) => { { const req = other; return req.header('name'); } });",
    helper + "defineHandler(({other: req}) => req.header('name'));",
    helper + "defineHandler(c => 'safe' ?? c.req.query('q'));",
    helper + "defineHandler(c => c.req.query('q') ? 'yes' : 'no');",
    helper + "defineHandler(({req}) => req.header('name') ?? '').respondWith(toText);",
    helper +
      "const h = defineHandler(c => c.req.query('q')); export type T = typeof h; app.get('/', h.respondWith(toText));",
    helper +
      "const { respondWith } = defineHandler(c => c.req.query('q')); app.get('/', respondWith(toText));",
    helper +
      "const h = defineHandler(c => c.req.query('q')); const alias = h; const text = alias.respondWith; app.get('/', text(toText));",
    helper + "const make = defineHandler({response: schema}); make(c => c.req.query('q'));",
    helper +
      "const opts = {}; Object.assign(opts, {response: schema}); defineHandler(opts)(c => c.req.query('q'));",
    helper + "let h = defineHandler(c => c.req.query('q')); app.get('/', h.respondWith(toText));",
    helper + "defineHandler(function* (c) { return c.req.header('name'); });",
    helper + "defineHandler(c => { c = other; return c.req.query('q'); });",
    helper + "const opts = {}; opts.response = schema; defineHandler(opts)(c => c.req.query('q'));",
    helper + "defineHandler(() => '<b>hello</b>');",
    helper + "defineHandler(c => ({ q: c.req.query('q') }));",
    helper + "defineHandler(c => c.text(c.req.query('q') ?? ''));",
    helper + 'defineHandler(c => c.req.query());',
    helper + 'defineHandler(c => c.req.param());',
    helper + 'defineHandler(c => c.req.header());',
    helper + "defineHandler(c => c.req.header(''));",
    helper + "defineHandler(c => c.req.queries('q'));",
    helper + "defineHandler({ response: schema })(c => c.req.param('id'));",
    helper + "defineHandler({ ['response']: validate })(c => c.req.query('q'));",
    helper + "const opts = { response }; defineHandler(opts)(c => c.req.header('name'));",
    helper + "defineHandler({ ...options })(c => c.req.param('id'));",
    helper + "defineHandler(options)(c => c.req.param('id'));",
    helper + "defineHandler(c => c.req.query('q')).respondWith((c, v) => c.text(v));",
    helper +
      "const h = defineHandler({})(c => c.req.param('id')); app.get('/', h.respondWith(toText));",
    helper + "defineHandler(() => 'ok').respondWith((c, value) => c.req.query('q'));",
    helper + "defineHandler(c => c.req.query('q'), c => c.text('ok'));",
    helper + "defineHandler({query: (v, c) => c.req.query('q')})(c => 'ok');",
    helper + "defineHandler(c => { function inner() { return c.req.param('id'); } return 'ok'; });",
    helper + "defineHandler(c => { { const c = other; return c.req.param('id'); } });",
    helper + "defineHandler({})((c, input) => input.req.query('q'));",
    helper + "function f(defineHandler) { return defineHandler(c => c.req.query('q')); }",
    "import { defineHandler } from 'other'; defineHandler(c => c.req.query('q'));",
    "import { defineMiddleware as defineHandler } from 'hono/handler'; defineHandler(c => c.req.query('q'));",
    "app.get('/', c => c.req.query('q'));",
  ],
  invalid: [
    invalid(helper + "defineHandler(c => fallback ?? c.req.query('q'));"),
    invalid(helper + "defineHandler(c => ok ? c.req.header('name') : '');"),
    invalid(
      helper +
        "const opts = { response: undefined }; delete opts.response; defineHandler(opts)(c => c.req.query('q'));",
    ),
    invalid(helper + "defineHandler(function(this: void, ctx) { return ctx.req?.query('q'); });"),
    invalid(helper + "defineHandler(c => c['req']['header']('name'));"),
    invalid(
      helper +
        "const make = defineHandler({query: v => v}); app.get('/', make(c => c.req.query('q')));",
    ),
    invalid(helper + "const make = defineHandler; make(c => c.req.param('id'));"),
    invalid(
      helper +
        "const opts = {}; defineHandler(opts)(c => c.req.query('q')); opts.response = schema;",
    ),
    invalid(helper + "defineHandler({response: void 0})(c => c.req.header('name'));"),
    invalid(helper + "defineHandler({ response: undefined })(c => c.req.query('q'));"),
    invalid(
      helper +
        "app.get('/search', (c, next) => defineHandler(ctx => ctx.req.query('q'))(c, next));",
    ),
    invalid(helper + "const name = 'q'; defineHandler(c => c.req.query(name));"),
    {
      code: helper + "app.get('/search', defineHandler((c) => c.req.query('q')));",
      errors: [{ ...error, line: 2, column: 40, endColumn: 56 }],
    },
    invalid(helper + "defineHandler(auth, function(ctx) { return ctx.req.param('id'); });"),
    {
      code:
        helper +
        "defineHandler({query: schema})(auth, async c => { if (ok) return c.req.header('name')!; return await c.req.query('q'); });",
      errors: [error, error],
    },
    invalid(
      "import { defineHandler as make } from 'hono/handler'; const read = c => c.req.query('q'); make(read);",
    ),
    invalid(
      "import * as h from 'hono/handler'; h.defineHandler(read); function read(c) { return c.req.header('name') as string; }",
    ),
    invalid(
      helper +
        "const h = defineHandler(c => c.req.query('q')); app.get('/', h.respondWith(toText)); app.get('/default', h);",
    ),
  ],
} satisfies RuleTester.TestCases;
