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
    `function sum(x: number, f: (n: number) => number) { return f(x) + f(x + 1); }`,
    `async function repeat(item, run) { await run(); await run(); }`,
    `function sum(x: number, next: (n: number) => number) { return next(x) + next(x + 1); }`,
    `emitter.on('event', (item, done) => { done(); done(); });`,
    `app.use(async (c, next) => {
      if (c.req.path) { const next = () => 1; next(); }
      await next();
    });`,
    `app.use(async (c, next) => {
      try { await next(); } catch (next) { next(); }
    });`,
    `app.use(async (c, next) => {
      const later = () => next();
      register(() => next());
      await next();
    });`,
    `app.use(async (c, next) => {
      if (c.req.path) await (async () => next())();
      else await next();
    });`,
    `app.use(async (c, next) => {
      await (async () => { if (c.req.path) return next(); await next(); })();
    });`,
    `app.use(async (c, next) => {
      await promise.then(() => next(), () => next());
    });`,
    `app.use(async (c, next) => {
      await (async (next) => next())(other);
      await next();
    });`,
    `app.use(async (c, next) => {
      try { if (c.req.path) return await next(); } catch { return; }
      await next();
    });`,
    `app.use(async (c, next) => {
      try { if (c.req.path) return await next(); } finally { log(); }
      await next();
    });`,
  ],
  invalid: [
    {
      code: 'app.use(async (c, next) => { await ((async () => next()) satisfies Function)(); await next(); });',
      errors: [{ messageId: 'multipleNext' }],
    },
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
    {
      code: `app.use(async (c, next) => {
        try { await Promise.resolve(); return await next(); }
        catch { await next(); }
      });`,
      errors: [{ line: 3, messageId: 'multipleNext' }],
    },
    {
      code: `app.use(async (c, next) => {
        try { await check(); await next(); return; } catch {}
        await next();
      });`,
      errors: [{ line: 3, messageId: 'multipleNext' }],
    },
    {
      code: `app.use(async (c, next) => {
        try { await next(); }
        finally { await next(); }
      });`,
      errors: [{ line: 3, messageId: 'multipleNext' }],
    },
    {
      code: `app.use(async (c, next) => {
        await (async () => next())();
        await next();
      });`,
      errors: [{ line: 3, messageId: 'multipleNext' }],
    },
    {
      code: `app.use(async (c, next) => {
        await Promise.resolve().then(() => next());
        await next();
      });`,
      errors: [{ line: 3, messageId: 'multipleNext' }],
    },
    {
      code: `app.use(async (c, next) => {
        await next();
        await (async () => next())();
      });`,
      errors: [{ line: 3, messageId: 'multipleNext' }],
    },
    {
      code: `app.use(async (request, proceed) => { await proceed(); await proceed(); });`,
      errors: [{ messageId: 'multipleNext' }],
    },
    {
      code: `async function mw(request, proceed) { await proceed(); await proceed(); }
        app.use('*', mw);`,
      errors: [{ messageId: 'multipleNext' }],
    },
    {
      code: `const mw: MiddlewareHandler = async (request, proceed) => { await proceed(); await proceed(); };`,
      errors: [{ messageId: 'multipleNext' }],
    },
    {
      code: `const mw = (async (request, proceed) => { await proceed(); await proceed(); }) satisfies MiddlewareHandler;`,
      errors: [{ messageId: 'multipleNext' }],
    },
    {
      code: `async function mw(request, proceed: Next) { await proceed(); await proceed(); }`,
      errors: [{ messageId: 'multipleNext' }],
    },
  ],
} satisfies RuleTester.TestCases;
