import type { RuleTester } from 'oxlint/plugins-dev';

const returns = (n: number) =>
  Array.from(
    { length: n },
    (_, i) => `if (c.req.query('k') === '${i}') return c.text('${i}');`,
  ).join('\n');

export default {
  valid: [
    `
      const app = new Hono();
      app.get('/', (c) => {
        ${returns(4)}
        return c.text('fallback');
      });
    `,
    `
      app.get('/', (c) => c.text('ok'));
    `,
    `
      app.get('/', async (c) => {
        const items = [1, 2, 3].map((x) => {
          ${returns(6)}
          return x;
        });
        return c.json(items);
      });
    `,
    `
      something.use('/', (c) => {
        ${returns(6)}
      });
    `,
    `
      const value = map.get('key');
    `,
    `
      emitter.on('data', (chunk) => {
        ${returns(6)}
      });
    `,
    `
      function onMessage(message) {
        ${returns(6)}
      }
      process.on('message', onMessage);
    `,
    `
      something.get((x) => {
        ${returns(6)}
      });
    `,
    `
      emitter.on('data', cb).get((x) => {
        ${returns(6)}
      });
    `,
    `
      const handler = (c) => {
        ${returns(4)}
        return c.text('fallback');
      };
      app.get('/', handler);
    `,
    `
      function helper(c) {
        ${returns(6)}
      }
      app.get('/', (c) => c.text('ok'));
    `,
    `
      let handler = (c) => {
        ${returns(6)}
      };
      app.get('/', handler);
    `,
    `
      import { handler } from './handler';
      app.get('/', handler);
    `,
    {
      code: `
        app.post('/', (c) => {
          ${returns(7)}
          return c.text('fallback');
        });
      `,
      options: [{ max: 8 }],
    },
  ],
  invalid: [
    {
      code: `
        const handler = ((c) => {
          if (a) return c.text('a');
          return c.text('b');
        }) satisfies Handler;
        app.get('/', handler);
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', data: { count: 2, max: 1 }, line: 2 }],
    },
    {
      code: `app.get('/', defineHandler((c) => { ${returns(6)} }) as Handler);`,
      errors: [{ messageId: 'tooManyReturns' }],
    },
    {
      code: `
        app.get('/report'.replace(/report/, () => 'summary'), (c) => {
          if (a) return c.text('a');
          return c.text('b');
        });
      `,
      options: [{ max: 1 }],
      errors: [
        {
          line: 2,
          column: 62,
          endColumn: 69,
          data: { count: 2, max: 1 },
          messageId: 'tooManyReturns',
        },
      ],
    },
    {
      code: `
        app.on(['GET', 'POST'].filter((m) => enabled(m)), '/x', (c) => {
          if (a) return c.text('a');
          return c.text('b');
        });
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', line: 2 }],
    },
    {
      code: `
        app.get('/a', defineHandler((c) => {
          if (a) return c.text('a');
          return c.text('b');
        }));
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', line: 2 }],
    },
    {
      code: `
        app.get('/a', defineHandler({ query })(async (c, input) => {
          if (a) return c.text('a');
          return c.text('b');
        }));
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', line: 2 }],
    },
    {
      code: `
        const app = new Hono();
        app.get('/', (c) => {
          ${returns(5)}
          return c.text('fallback');
        });
      `,
      errors: [{ messageId: 'tooManyReturns', data: { count: 6, max: 5 } }],
    },
    {
      code: `
        app.put('/items/:id', function (c) {
          if (a) return c.text('a');
          if (b) return c.text('b');
          return c.text('c');
        });
      `,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooManyReturns', data: { count: 3, max: 2 } }],
    },
    {
      code: `
        app.get('/a', (c) => c.text('a'))
          .post((c) => {
            if (a) return c.text('a');
            return c.text('b');
          });
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns' }],
    },
    {
      code: `
        app.on(['GET', 'POST'], '/x', async (c, next) => {
          await next();
        }, (c) => {
          if (a) return c.text('a');
          return c.text('b');
        });
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', line: 4 }],
    },
    {
      code: `
        app.get('/outer', (c) => {
          sub.get('/inner', (c2) => {
            if (a) return c2.text('a');
            return c2.text('b');
          });
          return c.text('outer');
        });
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', line: 3 }],
    },
    {
      code: `
        const handler = (c) => {
          if (a) return c.text('a');
          return c.text('b');
        };
        app.get('/', handler);
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', data: { count: 2, max: 1 }, line: 2 }],
    },
    {
      code: `
        app.post('/', handler);
        function handler(c) {
          if (a) return c.text('a');
          return c.text('b');
        }
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', line: 3 }],
    },
    {
      code: `
        const handler = function (c) {
          if (a) return c.text('a');
          return c.text('b');
        };
        app.get('/a', handler);
        app.get('/b', handler);
        app.on('POST', '/c', handler);
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', line: 2 }],
    },
    {
      code: `
        const PATH = '/items';
        app.get(PATH, (c) => {
          if (a) return c.text('a');
          return c.text('b');
        });
      `,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooManyReturns', line: 3 }],
    },
  ],
} satisfies RuleTester.TestCases;
