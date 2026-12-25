import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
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
