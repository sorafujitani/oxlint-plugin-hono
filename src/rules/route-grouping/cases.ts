import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    {
      code: "const app = new Hono(); app.get('/x', h); app.delete('/other', h); app.post('/x', h);",
      options: [{ order: ['get', 'post'] }],
    },
    "const app = new Hono(); app.on('GET', '/a', h); app.on('POST', '/b', h);",
    {
      code: "const app = new Hono(); app.post('/', h); app.get('/', h);",
      options: [{ order: ['post', 'get'] }],
    },
    `
      const app = new Hono();
      app.get('/path1', (c) => c.text('get'));
      app.post('/path1', (c) => c.text('post'));
      app.get('/path2', (c) => c.text('get'));
    `,
    `
      const app = new Hono();
      app.get('/path1', (c) => c.text('get'))
         .post((c) => c.text('post'));
    `,
    `
      const app = new Hono();
      app.get('/path1', (c) => c.text('get'));
      app.post('/path1', (c) => c.text('post'));
      app.delete('/path1', (c) => c.text('delete'));
    `,
    `
      const app = new Hono();
      const subApp = new Hono();
      app.get('/main', (c) => c.text('main'));
      app.route('/sub', subApp);
      subApp.get('/test', (c) => c.text('test'));
    `,
    `
      const books = new Hono();
      const users = new Hono();
      books.get('/books', (c) => c.text('get books'));
      books.post('/books', (c) => c.text('create book'));
      users.get('/users', (c) => c.text('get users'));
    `,
    `
      const books = new Hono();
      books.get('/books', (c) => c.text('get books'));
      const users = new Hono();
      users.get('/users', (c) => c.text('get users'));
      users.post('/users', (c) => c.text('create user'));
    `,
    {
      code: `
        const app = new Hono();
        app.post('/path1', (c) => c.text('post'))
           .get((c) => c.text('get'));
      `,
    },
  ],
  invalid: [
    {
      code: "const app = new Hono() satisfies Hono; app!.post('/x', h); (app as Hono).get('/x', h);",
      errors: [{ messageId: 'methodOrder' }],
    },
    {
      code: `
        export const a = new Hono();
        const b = new Hono();
        a.get('/x', h);
        b.get('/y', h);
        a.post('/x', h);
      `,
      errors: [{ messageId: 'instanceGroup', data: { instance: 'a' }, line: 6 }],
    },
    {
      code: "const app = new Hono(); app.on('GET', '/a', h); app.get('/b', h); app.on('POST', '/a', h);",
      errors: [{ messageId: 'routeGroup', data: { instance: 'app', path: '/a' } }],
    },
    {
      code: `
        const app = new Hono();
        app.get('/path1', (c) => c.text('get'));
        app.get('/path2', (c) => c.text('get'));
        app.post('/path1', (c) => c.text('post'));
      `,
      errors: [
        {
          line: 5,
          column: 8,
          endColumn: 16,
          data: { path: '/path1', instance: 'app' },
          messageId: 'routeGroup',
        },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.post('/path1', (c) => c.text('post'));
        app.get('/path1', (c) => c.text('get'));
      `,
      errors: [
        {
          messageId: 'methodOrder',
          data: { method: 'get', prevMethod: 'post', path: '/path1' },
          line: 4,
          column: 8,
          endColumn: 15,
        },
      ],
    },
    {
      code: `
        const app = new Hono();
        app.get('/a', c => c.text('a'));
        app.get('/b', c => c.text('b'));
        app.delete('/a', c => c.text('a'));
      `,
      errors: [{ messageId: 'routeGroup' }],
    },
    {
      code: `
        const books = new Hono();
        const users = new Hono();
        books.get('/books', (c) => c.text('get books'));
        users.get('/users', (c) => c.text('get users'));
        books.post('/books', (c) => c.text('create book'));
      `,
      errors: [
        {
          messageId: 'instanceGroup',
          data: { instance: 'books' },
          line: 6,
          column: 8,
          endColumn: 18,
        },
      ],
    },
  ],
} satisfies RuleTester.TestCases;
