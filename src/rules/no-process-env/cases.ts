import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    'const handler = (c, process) => c.text(process.env.VALUE);',
    {
      code: `
          const handler = (c) => {
            const apiKey = c.env.API_KEY;
            return c.json({ apiKey });
          };
        `,
    },
    {
      code: `
          const apiKey = process.env.API_KEY;
          const handler = (c) => {
            return c.json({ apiKey });
          };
        `,
    },
    {
      code: `
          function notAHandler(process) {
            const env = process.env;
          }
        `,
    },
    {
      code: `
          const handler = (context) => {
            const apiKey = process.env.API_KEY;
            return context.json({ apiKey });
          };
        `,
    },
  ],
  invalid: [
    {
      code: "app.get('/', c => c.text((process as NodeJS.Process).env.VALUE));",
      errors: [{ messageId: 'noProcessEnv' }],
    },
    {
      code: "app.get('/', c => { const inner = c => c.text(process.env.X); return inner(c); });",
      errors: [{ messageId: 'noProcessEnv' }],
    },
    {
      code: "const handler = c => { const inner = c => c.text('ok'); return c.text(process.env.VALUE); };",
      errors: [{ messageId: 'noProcessEnv' }],
    },
    {
      code: `
          const handler = (c) => {
            const apiKey = process.env.API_KEY;
            return c.json({ apiKey });
          };
        `,
      errors: [{ line: 3, column: 27, endColumn: 38, messageId: 'noProcessEnv' }],
    },
    {
      code: `
          app.get('/api', (c) => {
            console.log(process.env.NODE_ENV);
            return c.text('ok');
          })
        `,
      errors: [{ messageId: 'noProcessEnv' }],
    },
    {
      code: `
          async function handler(c, next) {
            const secret = process.env.SECRET;
            if (!secret) throw new Error('secret not set');
            await next();
          }
        `,
      errors: [{ messageId: 'noProcessEnv' }],
    },
  ],
} satisfies RuleTester.TestCases;
