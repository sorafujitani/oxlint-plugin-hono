import type { RuleTester } from 'oxlint/plugins-dev';

const helper = "import { defineHandler } from 'hono/handler';\n";
const make = helper + 'defineHandler({ response: schema })';
const error = { messageId: 'bypassedResponseValidation' };

function invalid(code: string) {
  return { code, errors: [error] };
}

export default {
  valid: [
    helper +
      'const opts = { response: schema }; const alias = opts; delete opts.response; defineHandler(alias)(c => c.json(user));',
    helper +
      'const opts = { response: schema }; const alias = opts; alias.response = null; defineHandler(opts)(c => c.json(user));',
    helper + 'const a = b, b = a; defineHandler(a)(c => c.json(user));',
    make + '(c => false ? c.json(user) : user);',
    make + '(c => ok ? wrap(c.json(user)) : user);',
    helper +
      'function read(c) { return c.json(user); } read = c => user; defineHandler({ response: schema })(read);',
    helper +
      'const no = undefined; const response = no; defineHandler({ response })(c => c.json(user));',
    make + '(() => user);',
    make + "(c => c.redirect('/login'));",
    make + '(c => c.json(problem, 401), () => user);',
    make + '(c => { function inner() { return c.json(user); } return user; });',
    make + '(c => { { const c = other; return c.json(user); } });',
    make + '(c => { c = other; return c.json(user); });',
    make + '((c, input) => input.json(user));',
    make + '(() => user).respondWith((c, value) => c.json(value, 201));',
    helper +
      'defineHandler({ query: (v, c) => c.json(problem, 400), response: schema })(() => user);',
    helper + 'defineHandler(c => c.json(user));',
    helper + 'defineHandler({ json: schema })(c => c.json(user));',
    helper + 'defineHandler(options)(c => c.json(user));',
    helper + 'defineHandler({ response: undefined })(c => c.json(user));',
    helper + 'defineHandler({ response: null })(c => c.json(user));',
    helper + 'const response = void 0; defineHandler({ response })(c => c.json(user));',
    helper + 'defineHandler({ response: schema, ...options })(c => c.json(user));',
    helper + 'defineHandler({ response: schema, [key]: other })(c => c.json(user));',
    helper +
      'const opts = { response: schema }; delete opts.response; defineHandler(opts)(c => c.json(user));',
    helper +
      'const opts = { response: schema }; delete opts?.response; defineHandler(opts)(c => c.json(user));',
    helper +
      'const opts = { response: schema }; delete (opts.response as any); defineHandler(opts)(c => c.json(user));',
    helper +
      'const opts = { response: schema }; (opts.response as any) = undefined; defineHandler(opts)(c => c.json(user));',
    helper +
      'const opts = { response: schema }; opts.response = undefined; defineHandler(opts)(c => c.json(user));',
    "import { defineHandler } from 'other'; defineHandler({ response: schema })(c => c.json(user));",
  ],
  invalid: [
    invalid(
      helper +
        'const opts = { response: schema }; const alias = opts; const make = defineHandler(alias); delete opts.response; make(c => c.json(user));',
    ),
    { code: make + '(c => ok ? c.json(one) : c.json(two))', errors: [error, error] },
    invalid(
      helper +
        'function read(c) { return c.json(user); } defineHandler({ response: schema })(read); read = c => user;',
    ),
    invalid(make + '((c = fallback) => c.json(user));'),
    invalid(make + '(c => (c?.json)(user));'),
    {
      code: make + '(c => c.json(user));',
      errors: [{ ...error, line: 2, column: 41, endColumn: 53 }],
    },
    invalid(
      make + "((c) => { const user = { id: '1', extra: 'internal' }; return c.json(user); });",
    ),
    {
      code:
        make +
        "(auth, async ctx => { if (ok) return ctx.json(user, 201, { 'X-Id': id }); return await ctx.json(problem, 400); });",
      errors: [error, error],
    },
    invalid(make + '(c => c.json(user)).respondWith((c, value) => c.json(value));'),
    invalid(
      helper +
        "const opts = { ...other, ['response']: schema } as const; const build = defineHandler(opts); build(function(ctx) { return ctx['json'](user) as Response; });",
    ),
    invalid(
      "import { defineHandler as make } from 'hono/handler'; const read = c => c.json(user); make({ response })(read);",
    ),
    invalid(
      "import * as h from 'hono/handler'; h.defineHandler({ response: z.object({}) })(read); function read(c) { return c.json(user); }",
    ),
  ],
} satisfies RuleTester.TestCases;
