import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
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
