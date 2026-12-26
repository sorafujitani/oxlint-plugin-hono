import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    'async function read(response: Response) { response.json(); }',
    'function read(req: Request) { req.text(); }',
    "app.get('/', c => { { const c = other; c.json(); } return c.text('ok'); });",
    `
      const app = new Hono();
      app.get('/', (c) => {
        return c.json({ message: 'hello' });
      });
    `,
    `
      app.get('/', (c) => c.json({ message: 'hello' }));
    `,
    `
      app.get('/', (c) => {
        const response = c.json({ message: 'hello' });
        return response;
      });
    `,
    `
      app.get('/', (c) => {
        return someFunction(c.json({ message: 'hello' }));
      });
    `,
    `
      app.get('/', async (c) => {
        await c.json({ message: 'hello' });
      });
    `,
    `
      app.get('/', async (c) => {
        const body = await c.req.json();
        return c.text('ok');
      });
    `,
    `
      const other = { json: () => {} };
      other.json();
    `,
    `
      app.get('/', (c) => {
        const helper = () => {
          return c.text('nested');
        };
        return helper();
      });
    `,
  ],
  invalid: [
    {
      code: "app.get('/', c => { c.body('ok'); c.notFound(); });",
      errors: [
        { messageId: 'unusedContextResponse', data: { methodName: 'c.body()' } },
        { messageId: 'unusedContextResponse', data: { methodName: 'c.notFound()' } },
      ],
    },
    {
      code: `
        app.get('/', (c) => {
          c.json({ message: 'hello' });
        });
      `,
      errors: [
        {
          line: 3,
          column: 10,
          endColumn: 38,
          data: { methodName: 'c.json()' },
          messageId: 'unusedContextResponse',
        },
      ],
    },
    {
      code: `
        app.get('/', (c) => {
          c.text('hello');
        });
      `,
      errors: [{ messageId: 'unusedContextResponse' }],
    },
    {
      code: `
        app.get('/', (c) => {
          c.redirect('/');
        });
      `,
      errors: [{ messageId: 'unusedContextResponse' }],
    },
    {
      code: `
        app.get('/', (c) => {
          const helper = () => {
            c.json({ message: 'nested unused' });
          };
        });
      `,
      errors: [{ messageId: 'unusedContextResponse' }],
    },
    {
      code: `
        app.get('/', (c) => {
          c.json({ message: 'ignored' });
          return c.text('ok');
        });
      `,
      errors: [{ messageId: 'unusedContextResponse' }],
    },
    {
      code: `
        app.get('/', (ctx) => {
          ctx.json({ message: 'ignored' });
        });
      `,
      errors: [{ messageId: 'unusedContextResponse' }],
    },
  ],
} satisfies RuleTester.TestCases;
