import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    `
      import { defineHandler, composeHandlers } from 'hono/handler';
      app.get('/users/:id', defineHandler(c => c.text(c.req.param('id'))));
      const getPost = defineHandler(c => c.text(c.req.param('id')));
      app.get('/posts/:id', getPost);
      app.get('/books/:id', composeHandlers(auth, c => c.text(c.req.param('id'))));
      app.get('/direct/:id', c => c.text(c.req.param('id')));
    `,
    `
      import { defineHandler, composeHandlers } from 'hono/handler';
      import { external } from './handlers';
      const validate = c => c.req.param('notContext');
      const get = defineHandler({ param: validate, query: c => c.req.param('skip') })(
        c => c.text(c.req.param('id'))
      );
      app.get('/users/:id', composeHandlers(validator('param', validate), get, external));
      app.get('/books/:id', unknownWrapper(validate));
    `,
    `
      import { defineHandler } from 'other';
      app.get('/users/:id', defineHandler(c => c.req.param('other')));
      function register(composeHandlers) {
        app.get('/books/:id', composeHandlers(c => c.req.param('other')));
      }
    `,
    `
      function get(c) { return c.req.param('wrong'); }
      get = c => c.req.param('id');
      app.get('/:id', defineHandler(get));
    `,
    `
      function defineHandler(fn: F): Handler;
      function defineHandler(fn: G): Handler;
      function defineHandler(fn) { return ctx => fn(ctx.other); }
      app.get('/:id', defineHandler(c => c.req.param('other')));
    `,
    "app.get('/:id{[^{]+}/:org', c => c.req.param('org'));",
    "app.on('GET', ['/items/:id', '/items'], c => c.req.param('id'));",
    "app.on('GET', ['/items/:id', dynamic], c => c.req.param('other'));",
    "app.get('/users/:id{[0-9]+}?', c => c.req.param('id'));",
    `
      const app = new Hono().basePath('/org/:org');
      app.get('/users', c => c.text(c.req.param('org')));
      const group = app.get('/ping', ping).basePath('/teams/:team');
      const alias = group;
      alias.on('GET', '/:id', c => c.json([c.req.param('org'), c.req.param('team'), c.req.param('id')]));
    `,
    "app.basePath(prefix).get('/users', c => c.req.param('org'));",
    "let app = new Hono().basePath('/:org' as const); app.get('/', c => c.req.param('org'));",
    "let app = new Hono(); app = app.basePath('/:org'); app.get('/', c => c.req.param('org'));",
    "app.get('/items/:item-id{[0-9]+}', ctx => ctx.req.param('item-id'));",
    "app.get('/items/:id', c => { const read = c => c.req.param('other'); return c.text('ok'); });",
    `
      const app = new Hono();
      app.get('/posts/:id', (c) => {
        const id = c.req.param('id');
        return c.text(id);
      });
    `,
    `
      const app = new Hono();
      app.get('/posts/:postId/comments/:commentId', (c) => {
        const postId = c.req.param('postId');
        const commentId = c.req.param('commentId');
        return c.text('ok');
      });
    `,
    `
      const app = new Hono();
      app.get('/posts/:id?', (c) => {
        const id = c.req.param('id');
        return c.text(id);
      });
    `,
    `
      const app = new Hono();
      app.get('/hello', (c) => {
        return c.text('hello');
      });
    `,
    `
      const app = new Hono();
      app.get('/posts/:id', (c) => {
        const params = c.req.param();
        return c.json(params);
      });
    `,
    `
      app.get('/posts/:id', async (c, next) => {
        await next();
        const id = c.req.param('id');
      });
    `,
  ],
  invalid: [
    {
      code: `
        import { defineHandler, composeHandlers } from 'hono/handler';
        app.get('/users/:id', defineHandler(c => c.text(c.req.param('userId'))));
        const getPost = defineHandler(c => c.text(c.req.param('postId')));
        app.get('/posts/:id', getPost);
        app.get('/books/:id', composeHandlers(auth, c => c.text(c.req.param('bookId'))));
      `,
      errors: [
        {
          messageId: 'paramMismatch',
          data: { paramName: 'userId', routePath: '/users/:id', expectedParams: 'id' },
        },
        {
          messageId: 'paramMismatch',
          data: { paramName: 'postId', routePath: '/posts/:id', expectedParams: 'id' },
        },
        {
          messageId: 'paramMismatch',
          data: { paramName: 'bookId', routePath: '/books/:id', expectedParams: 'id' },
        },
      ],
    },
    {
      code: `
        import { defineHandler as define } from 'hono/handler';
        import * as helpers from 'hono/handler';
        const get = define({ query: value => value })((ctx, input) => ctx.req.param('id'));
        const composed = helpers.composeHandlers(auth, get as Handler);
        app.get('/users/:id', composed);
        app.get(dynamic, composed);
        app.basePath('/org/:org').on('GET', '/posts/:post', composed);
        app.get('/books/:book', get);
      `,
      errors: [
        {
          messageId: 'paramMismatch',
          data: {
            paramName: 'id',
            routePath: '/org/:org/posts/:post',
            expectedParams: 'org, post',
          },
        },
        {
          messageId: 'paramMismatch',
          data: { paramName: 'id', routePath: '/books/:book', expectedParams: 'book' },
        },
      ],
    },
    {
      code: `
        import * as helpers from 'hono/handler';
        const withQuery = helpers['defineHandler']({ query: value => value });
        const build = withQuery;
        type GetUser = { id: string };
        const GetUser = build(c => c.req.param('userId'));
        app.get('/users/:id', GetUser);
      `,
      errors: [
        {
          messageId: 'paramMismatch',
          data: { paramName: 'userId', routePath: '/users/:id', expectedParams: 'id' },
        },
      ],
    },
    {
      code: `
        app.get('/users/:id', get);
        function get(c) { return c.text(c.req.param('userId')); }
      `,
      errors: [
        {
          messageId: 'paramMismatch',
          data: { paramName: 'userId', routePath: '/users/:id', expectedParams: 'id' },
        },
      ],
    },
    {
      code: "app.on('GET', ['/items/:id','/org/:org'] as const, c => c.req.param('missing'));",
      errors: [
        {
          messageId: 'paramMismatch',
          data: {
            paramName: 'missing',
            routePath: '/items/:id, /org/:org',
            expectedParams: 'id, org',
          },
        },
      ],
    },
    {
      code: `
        const app = new Hono().basePath('/org/:org');
        app.get('/users/:id', c => c.text(c.req.param('typo')));
        { const app = new Hono(); app.get('/users', c => c.text(c.req.param('org'))); }
      `,
      errors: [
        {
          messageId: 'paramMismatch',
          data: { paramName: 'typo', routePath: '/org/:org/users/:id', expectedParams: 'org, id' },
        },
        {
          messageId: 'paramMismatch',
          data: { paramName: 'org', routePath: '/users', expectedParams: '(none)' },
        },
      ],
    },
    {
      code: "app.on('GET', '/items/:id', c => { const read = () => c.req.param('other'); return read(); });",
      errors: [
        {
          messageId: 'paramMismatch',
          data: { paramName: 'other', routePath: '/items/:id', expectedParams: 'id' },
        },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.get('/posts/:postId', (c) => {
          const id = c.req.param('id');
          return c.text(id);
        });
      `,
      errors: [
        {
          line: 4,
          column: 33,
          endColumn: 37,
          message:
            "Parameter 'id' is not defined in the route path '/posts/:postId'. Expected one of: postId",
        },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.get('/users/:userId', (c) => {
          const id = c.req.param('userIk');
          return c.text(id);
        });
      `,
      errors: [
        {
          message:
            "Parameter 'userIk' is not defined in the route path '/users/:userId'. Expected one of: userId",
        },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.get('/hello', (c) => {
          const id = c.req.param('id');
          return c.text('hello');
        });
      `,
      errors: [
        {
          message:
            "Parameter 'id' is not defined in the route path '/hello'. Expected one of: (none)",
        },
      ],
    },
    {
      code: `
        app.get('/posts/:postId/comments/:commentId', (c) => {
          const id = c.req.param('id');\x20
        });
      `,
      errors: [
        {
          message:
            "Parameter 'id' is not defined in the route path '/posts/:postId/comments/:commentId'. Expected one of: postId, commentId",
        },
      ],
    },
  ],
} satisfies RuleTester.TestCases;
