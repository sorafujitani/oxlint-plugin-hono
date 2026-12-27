import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    "let path = '/files/*/:name?'; path = '/ok'; app.get(path, h);",
    "const path = '/files/*/:name?'; function mount(path) { app.get(path, h); }",
    'const a = b, b = a; app.get(a, h);',
    "app.get('/files/*/:name', h);",
    "app.get('/files/:name?', h);",
    "app.get('/users/:id', h);",
    "app.get('/files/x*y/:name?', h);",
    "app.get('/files/*/dir/:name?', h);",
    "app.get('/files/*/:name?/details', h);",
    "app.get('/files/*/:name{a/b}?', h);",
    "app.get('/users/:__proto__id', h);",
    "app.get('/users/__proto__', h);",
    "app.get('/:id{^abc}', h);",
    "app.basePath('/files/*/:name?').get('/details', h);",
    "app.basePath('/files/*/:name?/details').get('/ok', h);",
    "app.on('GET', ['/ok', dynamic], h);",
    "app.on([] as const, '/files/*/:name?', h);",
    "app.on([...[]], ['/files/*/:name?'], h);",
    "app.get('/files/*/:name?', ...[] as const);",
    "app.get('/files/*/:name?').get('/ok', h);",
    "app.get('/files/*/:name?').use(async (c, next) => next());",
    "app.basePath('/files/*/:name?').use(async (c, next) => next());",
    "const paths = ['/files/*/:name?']; paths.pop(); app.on('GET', paths, h);",
    "app.basePath('/users/:__proto__');",
    'app.get(`/files/${dir}/*/:name?`, h);',
    "map.get('/:__proto__'); axios.get('/:__proto__', {});",
  ],
  invalid: [
    {
      code: "const path = '/files/*/:name?'; app.get(path, h); app.post(path, h);",
      errors: [{ messageId: 'optionalAfterWildcard', column: 13, endColumn: 30 }],
    },
    {
      code: "app.get('/files/*/:name?').get(c => c.text('ok'));",
      errors: [{ messageId: 'optionalAfterWildcard', column: 8, endColumn: 25 }],
    },
    {
      code: "app.basePath('/users/:__proto__').use(async (c, next) => next());",
      errors: [{ messageId: 'protoParam', column: 13, endColumn: 32 }],
    },
    {
      code: "app.basePath('/files/*/:name?').get(c => c.text('ok'));",
      errors: [{ messageId: 'optionalAfterWildcard', column: 13, endColumn: 30 }],
    },
    {
      code: "app.on('GET', ['/ok', ...['/files/*/:name?'] as const], h);",
      errors: [{ messageId: 'optionalAfterWildcard', column: 26, endColumn: 43 }],
    },
    {
      code: "const paths = ['/files/*/:name?']; app.on('GET', paths, h);",
      errors: [{ messageId: 'optionalAfterWildcard', column: 15, endColumn: 32 }],
    },
    {
      code: "app.get('/files/*/:name?', h);",
      errors: [
        {
          messageId: 'optionalAfterWildcard',
          data: { path: '/files/*/:name?' },
          line: 1,
          column: 8,
          endColumn: 25,
        },
      ],
    },
    {
      code: "app.on(['GET', 'POST'], ['/ok', '/files/x*/:name?'] as const, h);",
      errors: [
        {
          messageId: 'optionalAfterWildcard',
          data: { path: '/files/x*/:name?' },
          column: 32,
          endColumn: 50,
        },
      ],
    },
    {
      code: "app.get('/users/:__proto__', h);",
      errors: [
        { messageId: 'protoParam', data: { path: '/users/:__proto__' }, column: 8, endColumn: 27 },
      ],
    },
    {
      code: 'app.use(`/users/:__proto__{[0-9]+}?`, mw);',
      errors: [{ messageId: 'protoParam' }],
    },
    {
      code: "app.post('/:__proto__-id', h);",
      errors: [{ messageId: 'protoParam' }],
    },
    {
      code: "app.all('/files/*/:name?/:ext?', h);",
      errors: [{ messageId: 'optionalAfterWildcard' }],
    },
    {
      code: `const files = new Hono().basePath('/files/*/:name?/details');
        files.get('/:id?', h);
        files.get('/:ext?', h);`,
      errors: [{ messageId: 'optionalAfterWildcard', line: 1, column: 34, endColumn: 59 }],
    },
    {
      code: "const users = app.basePath('/users/:__proto__'); users.get('/a', h).post('/b', h);",
      errors: [{ messageId: 'protoParam', column: 27, endColumn: 46 }],
    },
    {
      code: "const files = new Hono().basePath('/files/*'); files.get('/:name{[a-z]+}?', h);",
      errors: [{ messageId: 'optionalAfterWildcard', data: { path: '/files/*/:name{[a-z]+}?' } }],
    },
  ],
} satisfies RuleTester.TestCases;
