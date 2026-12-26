import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    "const app = new Hono(); app.get('/users'); app.get('/users', h);",
    "const app = new Hono({strict: false}); app.get('/a/', a); app.get('/a', b);",
    "const app = new Hono({strict: false}); app.get('/a', a); app.get('/a/', b);",
    "const app = new Hono(); const mw = async (c, next) => next(); app.get('/', mw); app.get('/', h);",
    "const app = new Hono(); app.get('/', (async (c, next) => next()) satisfies MiddlewareHandler); app.get('/', h);",
    "const app = new Hono(); app.use('/', async (c, next) => next()); app.get('/', h);",
    `
      const app = new Hono();
      app.get('/files/*/:name?', first);
      app.get('/files/*', second);
      app.get('/files/*/:name', third);
    `,
    `
      const app = new Hono();
      const child = new Hono();
      child.get('/:name?', h);
      app.route('/files/*', child);
      app.get('/files/*', h);
    `,
    "const app = new Hono(); app.get('/users/:id', h); app.get('/users/:__proto__', h);",
    `
      const app = new Hono();
      app.get('/posts', first);
      app.get('/posts/:id?', second);
      app.get('/teams/:id', first);
      app.get('/teams/:id?', second);
    `,
    `
      const app = new Hono();
      const child = new Hono();
      child.get('/:id?', h);
      app.all('/users', h);
      app.route('/users', child);
    `,
    `
      const app = new Hono();
      app.get('/', (c) => c.text('get'));
      app.post('/', (c) => c.text('post'));
    `,
    `
      const app = new Hono();
      app.use('*', logger());
      app.use('/a', mw);
      app.get('/a', (c) => c.text('a'));
    `,
    `
      const app = new Hono();
      app.get('/a', (c) => c.text('a'));
      app.get('/a/', (c) => c.text('a/'));
    `,
    `
      const app = new Hono();
      app.get('/post/:id{[0-9]+}', (c) => c.text('number'));
      app.get('/post/:id', (c) => c.text('any'));
    `,
    `
      const app = new Hono();
      app.get('/foo', (c) => c.text('foo'));
      app.get('*', (c) => c.text('fallback'));
    `,
    `
      const app = new Hono();
      app.get('/x', (c) => c.text('get'));
      app.all('/x', (c) => c.text('Method Not Allowed', 405));
    `,
    `
      const book = new Hono();
      const app = new Hono();
      book.get('/', (c) => c.text('book'));
      app.get('/', (c) => c.text('app'));
    `,
    `
      const app = new Hono();
      const v1 = app.basePath('/v1');
      const v2 = app.basePath('/v2');
      v1.get('/book', (c) => c.text('v1'));
      v2.get('/book', (c) => c.text('v2'));
    `,
    `
      const book = new Hono();
      book.get('/book', (c) => c.text('List Books'));
      book.post('/book', (c) => c.text('Create Book'));
      const user = new Hono().basePath('/user');
      user.get('/', (c) => c.text('List Users'));
      user.post('/', (c) => c.text('Create User'));
      const app = new Hono();
      app.route('/', book);
      app.route('/', user);
    `,
    `
      const book = new Hono();
      const app = new Hono();
      app.route('/book', book);
      book.get('/', (c) => c.text('late'));
      app.get('/book', (c) => c.text('app'));
    `,
    `
      const app = new Hono();
      const two = new Hono();
      const three = new Hono();
      three.get('/hi', (c) => c.text('hi'));
      app.route('/two', two);
      two.route('/three', three);
      app.get('/two/three/hi', (c) => c.text('app'));
    `,
    `
      const app = new Hono();
      app.get('/a', async (c, next) => { await next(); });
      app.get('/a', (c) => c.text('a'));
    `,
    `
      const app = new Hono();
      app.get(path, (c) => c.text('a'));
      app.get(path, (c) => c.text('b'));
      app.get(\`/\${prefix}/a\`, (c) => c.text('a'));
      app.get(\`/\${prefix}/a\`, (c) => c.text('b'));
    `,
    `
      const app = new Hono();
      const api = app.basePath(prefix);
      api.get('/a', (c) => c.text('a'));
      api.get('/a', (c) => c.text('b'));
    `,
    `
      const app = new Hono();
      if (dev) {
        app.get('/', (c) => c.text('dev'));
      } else {
        app.get('/', (c) => c.text('prod'));
      }
      isDev ? app.get('/x', a) : app.get('/x', b);
    `,
    `
      const app = new Hono();
      app.get('/', (c) => c.text('a'));
      function register() {
        app.get('/', (c) => c.text('b'));
      }
    `,
    `
      import app from './app';
      app.get('/', (c) => c.text('a'));
      app.get('/', (c) => c.text('b'));
      function register(router) {
        router.get('/', (c) => c.text('a'));
        router.get('/', (c) => c.text('b'));
      }
    `,
    `
      const app = new Hono();
      app.get('/', (c) => c.text('a'));
      {
        const app = other();
        app.get('/', (c) => c.text('b'));
      }
    `,
    `
      let app = new Hono();
      app.get('/', (c) => c.text('a'));
      app = new Hono();
      app.get('/', (c) => c.text('b'));
    `,
    `
      const app = new Hono();
      app.get('/a', mw).get((c) => c.text('a'));
      app.get('/b', (c, next) => next(), (c) => c.text('b'));
    `,
    `
      const app = new Hono();
      app
        .get('/endpoint', (c) => c.text('GET'))
        .post((c) => c.text('POST'))
        .delete((c) => c.text('DELETE'));
    `,
    `
      const app = new Hono();
      app.get(path, (c) => c.text('a'));
      app.post((c) => c.text('b'));
      app.post((c) => c.text('c'));
    `,
    `
      const app = new Hono();
      app.fetch(req).get('/', a);
      app.fetch(req).get('/', b);
      app[method]('/', a);
      app[method]('/', b);
    `,
    `
      const router = new Router();
      router.get('/', a);
      router.get('/', b);
      const map = new Map();
      map.get('/');
      map.get('/');
    `,
    `
      const app = new Hono();
      app.get('/book', a);
      app.route('/book', importedBook);
      const book = new Hono();
      book.get('/', b);
      app.route(prefix, book);
      app.route('/book');
    `,
    `
      const app = new Hono();
      app.on('GET', '/a');
      app.on('GET', '/a', a);
      app.on(method, '/a', b);
      app.on('GET', [path], c);
      app.on('GET', [, '/b'], d);
    `,
    `
      const app = new Hono();
      app.get('/a/:b?/c', x);
      app.get('/a/c', y);
    `,
    `
      const app = new Hono();
      app.get('/:lang?', x);
      app.get('/en', y);
    `,
  ],
  invalid: [
    {
      code: "const app = new Hono(); app.get('/users/:id?', first); app.get('/users', second);",
      errors: [{ messageId: 'duplicateRoute', data: { method: 'GET', path: '/users', line: 1 } }],
    },
    {
      code: "const app = <Hono>new Hono(); (<Hono>app).get('/x', h); app.get('/x', h);",
      errors: [{ messageId: 'duplicateRoute' }],
    },
    {
      code: "const app = new Hono(); app.on('GET', ['/a', '/b'], h).post(a); app.post('/b', b);",
      errors: [{ messageId: 'duplicateRoute' }],
    },
    {
      code: "const app = new Hono(); app.on(['GET', 'POST'] as const, ['/a', '/b'] as const, h); app.post('/b', b);",
      errors: [{ messageId: 'duplicateRoute' }],
    },
    {
      code: "const app = new Hono(); app.get('/x', async (c, next) => next(), c => c.text('first')); app.get('/x', h);",
      errors: [{ messageId: 'duplicateRoute' }],
    },
    {
      code: "const app = new Hono(); app.get('/x', async (c, next) => next()).get(c => c.text('first')); app.get('/x', h);",
      errors: [{ messageId: 'duplicateRoute' }],
    },
    {
      code: "const app = new Hono(); app.use('/x', mw, c => c.text('first')); app.get('/x', h);",
      errors: [{ messageId: 'shadowedByAll' }],
    },
    {
      code: "const app = new Hono(); app.get('/x').get(h); app.get('/x', h);",
      errors: [{ messageId: 'duplicateRoute' }],
    },
    {
      code: `
        const app = new Hono();
        app.get('/posts', first);
        app.get('/posts/:id?', second);
        app.get('/posts/:name', third);
        app.get('/posts/:other?', fourth);
      `,
      errors: [
        {
          messageId: 'duplicateRoute',
          data: { method: 'GET', path: '/posts/:name', line: 4 },
          line: 5,
        },
        {
          messageId: 'duplicateRoute',
          data: { method: 'GET', path: '/posts/:other?', line: 3 },
          line: 6,
        },
      ],
    },
    {
      code: `
        import { serve } from '@hono/node-server';
        import { Hono } from 'hono';
        import { logger } from 'hono/logger';

        const app = new Hono();

        app.use('*', logger());
        app.get('/', (c) => c.text('Hello'));
        app.get('/', (c) => c.text('Hello2'));

        serve(app);
      `,
      errors: [
        {
          messageId: 'duplicateRoute',
          data: { method: 'GET', path: '/', line: 9 },
          line: 10,
          column: 12,
          endColumn: 15,
        },
      ],
    },
    {
      code: `
        const app = new Hono<{ Bindings: Env }>();
        app.post('/a', a);
        app.post('/a', b);
        app.query('/q', a);
        app.query('/q', b);
        app.all('/x', a);
        app.all('/x', b);
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'POST', path: '/a', line: 3 } },
        { messageId: 'duplicateRoute', data: { method: 'QUERY', path: '/q', line: 5 } },
        { messageId: 'duplicateRoute', data: { method: 'ALL', path: '/x', line: 7 } },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.all('/hello', (c) => c.text('Any Method'));
        app.get('/hello', (c) => c.text('GET'));
      `,
      errors: [{ messageId: 'shadowedByAll', data: { method: 'GET', path: '/hello', line: 3 } }],
    },
    {
      code: `
        const app = new Hono();
        app.on('get', '/a', a);
        app.get('/a', b);
        app.on(['PUT', 'DELETE'], '/post', c);
        app.delete('/post', d);
        app.on('GET', ['/hello', '/ja/hello', '/hello'], e);
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/a', line: 3 } },
        { messageId: 'duplicateRoute', data: { method: 'DELETE', path: '/post', line: 5 } },
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/hello', line: 7 } },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.on('PURGE', '/cache', a);
        app.on('PURGE', '/cache', b);
      `,
      errors: [{ messageId: 'duplicateRoute', data: { method: 'PURGE', path: '/cache', line: 3 } }],
    },
    {
      code: `
        const app = new Hono();
        app.get('/user/:id', a);
        app.get('/user/:name', b);
        app.get('/post/:date{[0-9]+}', c);
        app.get('/post/:day{[0-9]+}', d);
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/user/:name', line: 3 } },
        {
          messageId: 'duplicateRoute',
          data: { method: 'GET', path: '/post/:day{[0-9]+}', line: 5 },
        },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.get('/api/animal/:type?', a);
        app.get('/api/animal', b);
        app.get('/api/animal/:kind', c);
        app.get('/:lang?', d);
        app.get('/', e);
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/api/animal', line: 3 } },
        {
          messageId: 'duplicateRoute',
          data: { method: 'GET', path: '/api/animal/:kind', line: 3 },
        },
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/', line: 6 } },
      ],
    },
    {
      code: `
        const api = new Hono().basePath('/api');
        api.get('/book', a);
        api.get('/book', b);
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/api/book', line: 3 } },
      ],
    },
    {
      code: `
        const app = new Hono();
        const api = app.basePath('/api');
        const v1 = api.basePath('/v1');
        app.get('/api/book', a);
        api.get('/book', b);
        v1.get('/book', c);
        app.get('/api/v1/book', d);
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/api/book', line: 5 } },
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/api/v1/book', line: 7 } },
      ],
    },
    {
      code: `
        const app = new Hono();
        const book = app.basePath('/book');
        app.get('/book', a);
        book.get('/', b);
      `,
      errors: [{ messageId: 'duplicateRoute', data: { method: 'GET', path: '/book', line: 4 } }],
    },
    {
      code: `
        const book = new Hono();
        book.get('/', (c) => c.text('List Books'));
        book.get('/:id', (c) => c.text('Get Book'));
        const app = new Hono();
        app.get('/book', (c) => c.text('app'));
        app.route('/book', book);
      `,
      errors: [
        {
          messageId: 'duplicateMountedRoute',
          data: { mountPath: '/book', method: 'GET', path: '/book', line: 6 },
          line: 7,
        },
      ],
    },
    {
      code: `
        const book = new Hono();
        book.post('/', a);
        const app = new Hono();
        app.route('/book', book);
        app.post('/book', b);
      `,
      errors: [{ messageId: 'duplicateRoute', data: { method: 'POST', path: '/book', line: 3 } }],
    },
    {
      code: `
        const book = new Hono();
        book.get('/book', a);
        book.post('/book', b);
        const app = new Hono();
        app.route('/', book);
        app.route('/', book);
      `,
      errors: [
        {
          messageId: 'duplicateMountedRoute',
          data: { mountPath: '/', method: 'GET', path: '/book', line: 3 },
        },
        {
          messageId: 'duplicateMountedRoute',
          data: { mountPath: '/', method: 'POST', path: '/book', line: 4 },
        },
      ],
    },
    {
      code: `
        const book = new Hono();
        book.get('/', a);
        book.get('/', b);
        const app = new Hono();
        app.route('/book', book);
      `,
      errors: [{ messageId: 'duplicateRoute', data: { method: 'GET', path: '/', line: 3 } }],
    },
    {
      code: `
        const app = new Hono();
        const two = new Hono();
        const three = new Hono();
        three.get('/hi', (c) => c.text('hi'));
        two.route('/three', three);
        app.route('/two', two);
        app.get('/two/three/hi', (c) => c.text('app'));
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/two/three/hi', line: 5 } },
      ],
    },
    {
      code: `
        const user = new Hono().basePath('/user');
        user.get('/', a);
        const api = new Hono().basePath('/api');
        api.get('/user', b);
        api.route('/', user);
      `,
      errors: [
        {
          messageId: 'duplicateMountedRoute',
          data: { mountPath: '/', method: 'GET', path: '/api/user', line: 5 },
        },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.get('/a/b', x);
        app.route('/a', new Hono().get('/b', y));
      `,
      errors: [
        {
          messageId: 'duplicateMountedRoute',
          data: { mountPath: '/a', method: 'GET', path: '/a/b', line: 3 },
        },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.get('/endpoint', a).post(b);
        app.post('/endpoint', c);
        app.get('/x', d);
        app.put(e);
        app.put('/x', f);
        app.use('/m', mw).get(g);
        app.get('/m', h);
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'POST', path: '/endpoint', line: 3 } },
        { messageId: 'duplicateRoute', data: { method: 'PUT', path: '/x', line: 6 } },
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/m', line: 8 } },
      ],
    },
    {
      code: `
        const route = new Hono()
          .get('/a', (c) => c.json({ a: 1 }))
          .get('/a', (c) => c.json({ a: 2 }));
        export default new Hono().post('/b', a).post('/b', b);
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/a', line: 3 } },
        { messageId: 'duplicateRoute', data: { method: 'POST', path: '/b', line: 5 } },
      ],
    },
    {
      code: `
        export function createApp() {
          const app = new Hono();
          app.get('/', a);
          app.get('/', b);
          return app;
        }
        const factory = () => new Hono().get('/', a).get('/', b);
      `,
      errors: [
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/', line: 4 } },
        { messageId: 'duplicateRoute', data: { method: 'GET', path: '/', line: 8 } },
      ],
    },
    {
      code: `
        const app = new Hono({ strict: false });
        app.get('/a/', a);
        app.get('/a/', b);
      `,
      errors: [{ messageId: 'duplicateRoute', data: { method: 'GET', path: '/a/', line: 3 } }],
    },
    {
      code: `
        const app = new Hono();
        app.get(\`/a\`, a);
        app.get('/a', b);
      `,
      errors: [{ messageId: 'duplicateRoute', data: { method: 'GET', path: '/a', line: 3 } }],
    },
    {
      code: `
        const app = new Hono() as Hono<Env>;
        app!.get('/a', a);
        (app as Hono).get('/a', b);
      `,
      errors: [{ messageId: 'duplicateRoute', data: { method: 'GET', path: '/a', line: 3 } }],
    },
    {
      code: `
        const app = new Hono();
        app.get('/a', (c) => c.text('a'));
        app.get('/a', async (c, next) => { await next(); });
      `,
      errors: [{ messageId: 'duplicateRoute', data: { method: 'GET', path: '/a', line: 3 } }],
    },
    {
      code: `
        const app = new Hono({ getPath: (req) => req.url });
        app.get('/www1.example.com/hello', a);
        app.get('/www1.example.com/hello', b);
      `,
      errors: [
        {
          messageId: 'duplicateRoute',
          data: { method: 'GET', path: '/www1.example.com/hello', line: 3 },
        },
      ],
    },
  ],
} satisfies RuleTester.TestCases;
