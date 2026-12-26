import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    "const app = new Hono(); app.get('/users'); app.use('*', logger);",
    "const app = new Hono(); app.use('/*', logger); app.get('/status', h);",
    "const app = new Hono(); app.get('/status', h); app.use('/admin/*', logger);",
    "const app = new Hono(); app.get('/status', h); app.use(`/admin/*`, logger);",
    "const app = new Hono(); app.get('/', h); function setup(app) { app.use(logger); }",
    {
      code: `
          import { Hono } from 'hono';
          const app = new Hono();
          app.use('*', (c, next) => next());
          app.get('/', (c) => c.text('ok'));
        `,
    },
    {
      code: `
          import { Hono } from 'hono';
          const app = new Hono();
          app.use((c, next) => next());
          app.use('*', (c, next) => next());
          app.get('/', (c) => c.text('ok'));
          app.post('/', (c) => c.text('ok'));
        `,
    },
    {
      code: `
          import { Hono } from 'hono';
          const app = new Hono();
          app.get('/', (c) => c.text('ok'));
        `,
    },
    {
      code: `
          import { Hono } from 'hono';
          const router = new Hono();
          router.use('/admin/*', (c, next) => next());
          router.get('/dashboard', (c) => c.text('admin'));

          const app = new Hono();
          app.route('/admin', router);
        `,
    },
    {
      code: `
          import { Hono } from 'hono';
          const app = new Hono();
          app.get('/', (c) => c.text('ok'));
          app.use('/admin', (c, next) => next()); // Path-specific, so it's fine
        `,
    },
    {
      code: `
          import { Hono } from 'hono';
          const app = new Hono();
          app.post('/', (c) => c.text('create'));
          app.use('/api/*', (c, next) => next()); // Path-specific, so it's fine
        `,
    },
  ],
  invalid: [
    {
      code: "const app = new Hono() satisfies Hono; app!.get('/status', h); (app as Hono).use('/*', logger);",
      errors: [{ messageId: 'placeMiddlewareBeforeRoutes' }],
    },
    {
      code: "const app = new Hono(); app.get('/status', h); app.use('/*', logger);",
      errors: [{ messageId: 'placeMiddlewareBeforeRoutes' }],
    },
    {
      code: `
          import { Hono } from 'hono';
          const app = new Hono();
          app.get('/', (c) => c.text('ok'));
          app.use('*', (c, next) => next());
        `,
      errors: [{ line: 5, column: 10, endColumn: 43, messageId: 'placeMiddlewareBeforeRoutes' }],
    },
    {
      code: `
          import { Hono } from 'hono';
          const app = new Hono();
          app.get('/', (c) => c.text('ok'));
          app.use((c, next) => next());
        `,
      errors: [{ messageId: 'placeMiddlewareBeforeRoutes' }],
    },
  ],
} satisfies RuleTester.TestCases;
