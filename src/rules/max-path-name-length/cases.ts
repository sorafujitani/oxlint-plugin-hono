import type { RuleTester } from 'oxlint/plugins-dev';

const SEG_30 = 'a'.repeat(30);
const SEG_31 = 'a'.repeat(31);

export default {
  valid: [
    `app.get('/${SEG_30}', (c) => c.text('ok'));`,
    `app.get('/users/${SEG_30}/items', (c) => c.text('ok'));`,
    `app.get('/', (c) => c.text('ok'));`,
    `app.get('/${SEG_30}/${SEG_30}/${SEG_30}', (c) => c.text('ok'));`,
    `app.get('/users/:${SEG_31}', (c) => c.text('ok'));`,
    `app.get('/users/:id{${'[0-9]'.repeat(10)}}', (c) => c.text('ok'));`,
    `app.get('/users/:${SEG_31}?', (c) => c.text('ok'));`,
    `app.get('/${'𝒂'.repeat(30)}', (c) => c.text('ok'));`,
    {
      code: `app.get('/abcdefghij', (c) => c.text('ok'));`,
      options: [{ max: 10 }],
    },
    `
      const value = map.get('${SEG_31}');
      axios.get('/${SEG_31}', { params: {} });
      const config = { params: {} };
      axios.get('/${SEG_31}', config);
      map.set('${SEG_31}', 1);
      emitter.on('${SEG_31}', listener);
      app.get(\`/\${prefix}/${SEG_31}\`, handler);
      app.use('/${SEG_31}/*', logger());
    `,
  ],
  invalid: [
    {
      code: `app.get('/${SEG_31}', (c) => c.text('ok'));`,
      errors: [
        {
          line: 1,
          column: 8,
          endColumn: 42,
          messageId: 'tooLong',
          data: { segment: SEG_31, path: `/${SEG_31}`, length: 31, max: 30 },
        },
      ],
    },
    {
      code: `app.get('/users/abcdefghijk', h);`,
      options: [{ max: 10 }],
      errors: [
        {
          messageId: 'tooLong',
          data: { segment: 'abcdefghijk', path: '/users/abcdefghijk', length: 11, max: 10 },
        },
      ],
    },
    {
      code: `app.get('/abcdef/ok/ghijkl', h);`,
      options: [{ max: 5 }],
      errors: [
        {
          messageId: 'tooLong',
          data: { segment: 'abcdef', path: '/abcdef/ok/ghijkl', length: 6, max: 5 },
        },
        {
          messageId: 'tooLong',
          data: { segment: 'ghijkl', path: '/abcdef/ok/ghijkl', length: 6, max: 5 },
        },
      ],
    },
    {
      code: `
        const app = new Hono().basePath('/aaaaaa');
        app
          .get('/bbbbbb', h)
          .post('/cccccc', h)
          .put('/dddddd', h)
          .delete('/eeeeee', h)
          .patch('/ffffff', h)
          .options('/gggggg', h)
          .all('/hhhhhh', h);
        app.route('/iiiiii', books);
        app.on('GET', '/jjjjjj', h);
        app.on(['GET', 'POST'], ['/kkkkkk', '/ok', ...rest], h);
        app.get(\`/llllll\`, h);
        let reassigned = { params: {} };
        app.get('/mmmmmm', reassigned);
        app.get('/nnnnnn', importedHandler);
      `,
      options: [{ max: 5 }],
      errors: [
        'aaaaaa',
        'bbbbbb',
        'cccccc',
        'dddddd',
        'eeeeee',
        'ffffff',
        'gggggg',
        'hhhhhh',
        'iiiiii',
        'jjjjjj',
        'kkkkkk',
        'llllll',
        'mmmmmm',
        'nnnnnn',
      ].map((segment) => ({
        messageId: 'tooLong',
        data: { segment, path: `/${segment}`, length: 6, max: 5 },
      })),
    },
  ],
} satisfies RuleTester.TestCases;
