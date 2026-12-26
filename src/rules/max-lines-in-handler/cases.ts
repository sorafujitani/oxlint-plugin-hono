import type { RuleTester } from 'oxlint/plugins-dev';

const statements = (n: number) =>
  Array.from({ length: n }, (_, i) => `doSomething(${i});`).join('\n');

const handlerOf = (total: number, body = '(c) => {') => `${body}\n${statements(total - 2)}\n}`;

export default {
  valid: [
    {
      code: "app.get('/', c => {\n/*🎵*/ /* note */\nreturn c.json({});\n});",
      options: [{ max: 3, skipComments: true }],
    },
    `app.get('/', ${handlerOf(40)});`,
    `app.get('/', (c) => c.text('ok'));`,
    `something.use('/', ${handlerOf(60)});`,
    `const value = map.get('key');`,
    `emitter.on('data', ${handlerOf(60)});`,
    `
      function helper(c) {
        ${statements(60)}
      }
      app.get('/', (c) => c.text('ok'));
    `,
    `
      let handler = ${handlerOf(60)};
      app.get('/', handler);
    `,
    `
      import { handler } from './handler';
      app.get('/', handler);
    `,
    {
      code: `app.post('/', ${handlerOf(60)});`,
      options: [{ max: 60 }],
    },
    {
      code: `
        app.get('/', (c) => {
          a();

          b();

          c();
        });
      `,
      options: [{ max: 5, skipBlankLines: true }],
    },
    {
      code: `
        app.get('/', (c) => {
          // one
          a();
          /* two */
          /**
           * three
           */
          b();
        });
      `,
      options: [{ max: 4, skipComments: true }],
    },
    {
      code: `
        app.get('/', (c) => {
          /* first */ /* second */
          // third
          a();
        });
      `,
      options: [{ max: 3, skipComments: true }],
    },
    {
      code: `
        app.get('/', (c) => {
          // note

          a();
        });
      `,
      options: [{ max: 3, skipBlankLines: true, skipComments: true }],
    },
    `app.get('/', defineHandler(${handlerOf(40)}));`,
  ],
  invalid: [
    {
      code: "app.get('/', c => {\n/*🎵🎵🎵🎵🎵🎵🎵🎵*/ log(); /* note */\nreturn c.json({});\n});",
      options: [{ max: 3, skipComments: true }],
      errors: [{ messageId: 'tooManyLines' }],
    },
    {
      code: `
        const handler = (${handlerOf(4)}) satisfies Handler;
        app.get('/', handler);
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 4, max: 3 }, line: 2 }],
    },
    {
      code: `app.get('/', (${handlerOf(4)}) as Handler);`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines' }],
    },
    {
      code: `app.get('/report'.replace(/report/, () => 'summary'), ${handlerOf(4)});`,
      options: [{ max: 3 }],
      errors: [
        {
          line: 1,
          column: 54,
          endColumn: 61,
          data: { count: 4, max: 3 },
          messageId: 'tooManyLines',
        },
      ],
    },
    {
      code: `app.on(['GET', 'POST'].filter((m) => enabled(m)), '/x', ${handlerOf(4)});`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines' }],
    },
    {
      code: `app.get('/', ${handlerOf(41)});`,
      errors: [{ messageId: 'tooManyLines', data: { count: 41, max: 40 } }],
    },
    {
      code: `app.put('/items/:id', function (c) {\n${statements(3)}\n});`,
      options: [{ max: 4 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    {
      code: `
        app.get('/', (c) => {
          // one

          a();
        });
      `,
      options: [{ max: 4 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    {
      code: `
        app.get('/', (c) => {
          // one

          a();
        });
      `,
      options: [{ max: 3, skipBlankLines: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 4, max: 3 } }],
    },
    {
      code: `
        app.get('/', (c) => {
          // one

          a(); // trailing
          /* x */ b();
        });
      `,
      options: [{ max: 4, skipComments: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    {
      code: `
        app.get('/', (c) => {
          /* first */ a(); /* second */
          /* third */ /* fourth */
          b();
        });
      `,
      options: [{ max: 3, skipComments: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 4, max: 3 } }],
    },
    {
      code: `
        app.get('/', (c) => {
          /**
           * doc
           */
          a();
          b();
          c();
        });
      `,
      options: [{ max: 4, skipComments: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    {
      code: `
        app.get('/', (c) => {
          a(); /* start
          middle
          end */ b();
          c();
        });
      `,
      options: [{ max: 4, skipComments: true }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 } }],
    },
    {
      code: `
        app.get('/a', (c) => c.text('a'))
          .post(${handlerOf(4)});
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines', line: 3 }],
    },
    {
      code: `
        app.on(['GET', 'POST'], '/x', async (c, next) => {
          await next();
        }, ${handlerOf(4)});
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines', line: 4 }],
    },
    {
      code: `
        const handler = ${handlerOf(4)};
        app.get('/', handler);
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 4, max: 3 }, line: 2 }],
    },
    {
      code: `
        app.post('/', handler);
        function handler(c) {
          ${statements(3)}
        }
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines', line: 3 }],
    },
    {
      code: `
        const handler = ${handlerOf(4)};
        app.get('/a', handler);
        app.post('/b', handler);
      `,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines' }],
    },
    {
      code: `app.get('/', defineHandler(${handlerOf(4)}));`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooManyLines' }],
    },
    {
      code: `
        app.get('/', defineAuthedHandler({
          query: understanding(parse),
        })(async (c, { query }) => {
          ${statements(3)}
        }));
      `,
      options: [{ max: 4 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 5, max: 4 }, line: 4 }],
    },
    {
      code: `
        app.get('/outer', (c) => {
          sub.get('/inner', (c2) => {
            ${statements(3)}
          });
          return c.text('outer');
        });
      `,
      options: [{ max: 5 }],
      errors: [{ messageId: 'tooManyLines', data: { count: 8, max: 5 }, line: 2 }],
    },
  ],
} satisfies RuleTester.TestCases;
