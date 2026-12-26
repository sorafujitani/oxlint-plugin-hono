import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    "new Hono().basePath('/org/:org').get('/users/:id', h);",
    "const cache = new Map(); cache.get('/:id/:id');",
    "const a = b; const b = a; a.get('/:id', h);",
    `
      const app = new Hono();
      app.get('/users/:userId/posts/:postId', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get('/users/:id', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get('/hello', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get('/posts/:id/:id2', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get('/u/:user-id/:user-name', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get('/u/:a.b/:a.c', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get('/foo:bar/:bar', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.mount('/a/:user-id/:user-name', anotherApp);
    `,
    `
      const app = new Hono();
      app.get('/post/:date{[0-9]+}/:title{[a-z]+}', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get('/files/:name{\\\\d{4}}/:other', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get('/posts/:id?/comments/:commentId', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get('/wildcard/*', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.use(logger());
    `,
    `
      const app = new Hono();
      app.get(\`/users/\${prefix}/:id/:id\`, (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.get(sql\`/users/:id/:id\`, (c) => c.text('ok'));
    `,
    `
      cache.get('foo::bar::bar');
    `,
    `
      cache.get(\`foo::bar::bar\`);
    `,
    `
      const app = new Hono();
      app.get('/a/:/b/:', (c) => c.text('ok'));
    `,
    `
      get('/users/:id/:id');
    `,
    `
      const app = new Hono();
      app[method]('/users/:id/:id', (c) => c.text('ok'));
    `,
    `
      const app = new Hono();
      app.fire('/users/:id/:id');
    `,
    `
      const app = new Hono();
      app.on('GET');
    `,
    `
      const app = new Hono();
      app.on('GET', [, '/users/:id'], (c) => c.text('ok'));
    `,
  ],
  invalid: [
    { code: "app.get('/:id{[^{]+}/:id', h);", errors: [{ messageId: 'duplicateParam' }] },
    {
      code: "app.get('/:id/:id{[0-9]+}?', h);",
      errors: [
        { messageId: 'duplicateParam', data: { routePath: '/:id/:id{[0-9]+}?', paramName: 'id' } },
      ],
    },
    {
      code: `
        const app = new Hono().basePath('/org/:org');
        app.get('/users/:org', h);
        app.on('GET', ['/users/:org?', '/:id'], h);
        app.basePath('/admin/:org').get('/health', h);
      `,
      errors: [
        {
          messageId: 'duplicateParam',
          data: { routePath: '/org/:org/users/:org', paramName: 'org' },
          line: 3,
        },
        {
          messageId: 'duplicateParam',
          data: { routePath: '/org/:org/users/:org?', paramName: 'org' },
          line: 4,
        },
        {
          messageId: 'duplicateParam',
          data: { routePath: '/org/:org/admin/:org', paramName: 'org' },
          line: 5,
        },
      ],
    },
    {
      code: "const app = new Hono().basePath('/:org/:org'); app.get('/users/:id', h);",
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.get('/users/:id/posts/:id', (c) => c.text('ok'));
      `,
      errors: [
        {
          line: 3,
          column: 16,
          endColumn: 38,
          data: { routePath: '/users/:id/posts/:id', paramName: 'id' },
          messageId: 'duplicateParam',
        },
      ],
    },
    {
      code: `app.get('/:id{x/y}/@4/:id', handler);`,
      errors: [
        { messageId: 'duplicateParam', data: { routePath: '/:id{x/y}/@4/:id', paramName: 'id' } },
      ],
    },
    {
      code: `app.get('/:id{[}/:id', handler);`,
      errors: [
        { messageId: 'duplicateParam', data: { routePath: '/:id{[}/:id', paramName: 'id' } },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.get('/a/:id/b/:id/c/:id', (c) => c.text('ok'));
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.get('/a/:x/:x/b/:y/:y', (c) => c.text('ok'));
      `,
      errors: [{ messageId: 'duplicateParam' }, { messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.post('/users/:id/:id', (c) => c.text('ok'));
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.delete('/users/:id/:id', (c) => c.text('ok'));
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.use('/users/:id/:id', mw);
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.on('GET', '/users/:id/posts/:id', (c) => c.text('ok'));
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.on(['GET', 'POST'], ['/a/:x/:x'], (c) => c.text('ok'));
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.route('/users/:id/:id', sub);
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.mount('/a/:id/:id', anotherApp);
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.mount('/a/:user-id/b/:user-id', anotherApp);
      `,
      errors: [
        {
          message:
            "Route path '/a/:user-id/b/:user-id' declares ':user-id' more than once. Give each path parameter a unique name.",
        },
      ],
    },
    {
      code: `
        const app = new Hono().basePath('/:v/:v');
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.get('/post/:date{[0-9]+}/:date{[a-z]+}', (c) => c.text('ok'));
      `,
      errors: [
        {
          message:
            "Route path '/post/:date{[0-9]+}/:date{[a-z]+}' declares ':date' more than once. Give each path parameter a unique name.",
        },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.get('/posts/:id/comments/:id?', (c) => c.text('ok'));
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.get(\`/users/:id/posts/:id\`, (c) => c.text('ok'));
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
    {
      code: `
        const app = new Hono();
        app.get('/a/:id', (c) => c.text('ok')).get('/b/:x/:x', (c) => c.text('ok'));
      `,
      errors: [{ messageId: 'duplicateParam' }],
    },
  ],
} satisfies RuleTester.TestCases;
