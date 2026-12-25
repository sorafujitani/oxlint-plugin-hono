import type { RuleTester } from 'eslint';

export default {
  valid: [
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
      code: `
        const app = new Hono();
        app.get('/path1', (c) => c.text('get'));
        app.get('/path2', (c) => c.text('get'));
        app.post('/path1', (c) => c.text('post'));
      `,
      errors: [{ messageId: 'routeGroup' }],
    },
    {
      code: `
        const app = new Hono();
        app.post('/path1', (c) => c.text('post'));
        app.get('/path1', (c) => c.text('get'));
      `,
      errors: [{ messageId: 'methodOrder' }],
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
      errors: [{ messageId: 'instanceGroup' }],
    },
  ],
} satisfies Parameters<RuleTester['run']>[2];
