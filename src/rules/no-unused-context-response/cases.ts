import type { RuleTester } from 'eslint';

export default {
  valid: [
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
      code: `
        app.get('/', (c) => {
          c.json({ message: 'hello' });
        });
      `,
      errors: [{ messageId: 'unusedContextResponse' }],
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
} satisfies Parameters<RuleTester['run']>[2];
