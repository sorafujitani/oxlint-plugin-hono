import type { RuleTester } from 'eslint';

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
        await next(); // This is technically unreachable code, but if reachable it would be double next.\x20
                      // ESLint CodePath handles reachability.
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
      errors: [{ messageId: 'multipleNext' }],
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
} satisfies Parameters<RuleTester['run']>[2];
