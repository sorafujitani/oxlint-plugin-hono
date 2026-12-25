import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    `
      const middleware = async (c, next) => {
        await next();
      };
    `,
    `
      const middleware = async (c, next) => {
        if (c.req.header('X-Custom')) {
          await next();
        } else {
          await next();
        }
      };
    `,
    `
      const middleware = async (c, next) => {
        return c.text('Hello');
      };
    `,
    `
      const middleware = async (c, next) => {
        const otherFunc = async (c, next) => {
          await next();
        };
        await next();
      };
    `,
    `
      const middleware = async (c, next) => {
        if (true) {
          return next();
        }
        await next();
      };
    `,
  ],
  invalid: [
    {
      code: `
        const middleware = async (c, next) => {
          await next();
          await next();
        };
      `,
      errors: [{ line: 4, column: 16, endColumn: 22, messageId: 'multipleNext' }],
    },
    {
      code: `
        const middleware = async (c, next) => {
          if (condition) {
            await next();
          }
          await next();
        };
      `,
      errors: [{ messageId: 'multipleNext' }],
    },
    {
      code: `
        const middleware = async (c, next) => {
          while (true) {
            await next();
          }
        };
      `,
      errors: [{ messageId: 'multipleNext' }],
    },
  ],
} satisfies RuleTester.TestCases;
