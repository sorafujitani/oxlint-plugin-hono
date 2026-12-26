import type { RuleTester } from 'oxlint/plugins-dev';

const KEBAB = '^(/([a-z0-9]+(-[a-z0-9]+)*|:[a-zA-Z]+))*/?$';

export default {
  valid: [
    `
      app.get('/Get_Users', (c) => c.text('ok'));
    `,
    {
      code: `
        app.get('/users/:id', (c) => c.text('ok'));
        app.post('/user-groups', handler);
        app.get('/', (c) => c.text('ok'));
      `,
      options: [{ mustMatch: KEBAB }],
    },
    {
      code: `app.get('/users', (c) => c.text('ok'));`,
      options: [{ mustNotMatch: '[A-Z]' }],
    },
    {
      code: `
        app.get('/updates', (c) => c.text('ok'));
        app.get('/budget', (c) => c.text('ok'));
      `,
      options: [{ disallowedWords: ['update', 'get'] }],
    },
    {
      code: `app.get('/users/:delete', (c) => c.text('ok'));`,
      options: [{ disallowedWords: ['delete'] }],
    },
    {
      code: `app.get('/get/user', (c) => c.text('ok'));`,
      options: [{ disallowedWords: ['get-user'] }],
    },
    {
      code: `
        const value = map.get('Bad_Path');
        axios.get('/Bad_Path', { params: {} });
        const config = { params: {} };
        axios.get('/Bad_Path', config);
        const typedConfig = { params: {} } as AxiosRequestConfig;
        axios.get('/Bad_Path', typedConfig);
        const query = 'k';
        axios.get('/Bad_Path', query);
        map.set('Bad_Path', 1);
        emitter.on('Bad_Path', listener);
        app.get(\`/\${prefix}/Bad\`, handler);
        app.use('/Bad_Path/*', logger());
      `,
      options: [{ mustMatch: KEBAB }],
    },
  ],
  invalid: [
    {
      code: "app.get('/HTTPServer', handler);",
      options: [{ disallowedWords: ['server'] }],
      errors: [{ messageId: 'disallowedWord' }],
    },
    {
      code: `app.get('/getUsers', (c) => c.text('ok'));`,
      options: [{ mustMatch: KEBAB }],
      errors: [
        {
          line: 1,
          column: 8,
          endColumn: 19,
          messageId: 'mustMatch',
          data: { path: '/getUsers', pattern: KEBAB },
        },
      ],
    },
    {
      code: `app.post('/users/', handler);`,
      options: [{ mustNotMatch: '.+/$' }],
      errors: [{ messageId: 'mustNotMatch', data: { path: '/users/', pattern: '.+/$' } }],
    },
    {
      code: `
        app.get('/get-users', h);
        app.get('/users/get_all', h);
        app.get('/users/getAll', h);
        app.get('/USERS/GET', h);
      `,
      options: [{ disallowedWords: ['get'] }],
      errors: [
        { messageId: 'disallowedWord', data: { path: '/get-users', word: 'get' }, line: 2 },
        { messageId: 'disallowedWord', data: { path: '/users/get_all', word: 'get' }, line: 3 },
        { messageId: 'disallowedWord', data: { path: '/users/getAll', word: 'get' }, line: 4 },
        { messageId: 'disallowedWord', data: { path: '/USERS/GET', word: 'get' }, line: 5 },
      ],
    },
    {
      code: `app.get('/api/getUser', h);`,
      options: [{ disallowedWords: ['get-user'] }],
      errors: [{ messageId: 'disallowedWord', data: { path: '/api/getUser', word: 'get-user' } }],
    },
    {
      code: `app.get('/Delete', h);`,
      options: [{ mustMatch: KEBAB, mustNotMatch: '[A-Z]', disallowedWords: ['delete'] }],
      errors: [{ messageId: 'disallowedWord' }],
    },
    {
      code: `app.get('/users/delete', h);`,
      options: [{ mustMatch: KEBAB, disallowedWords: ['delete'] }],
      errors: [{ messageId: 'disallowedWord' }],
    },
    {
      code: `app.get('/Users', h);`,
      options: [{ mustMatch: KEBAB, mustNotMatch: '[A-Z]' }],
      errors: [{ messageId: 'mustNotMatch' }],
    },
    {
      code: `app.get('/v1/users', h);`,
      options: [{ mustMatch: KEBAB, mustNotMatch: '^/v\\d+/' }],
      errors: [{ messageId: 'mustNotMatch' }],
    },
    {
      code: `
        const app = new Hono().basePath('/API');
        app
          .get('/A', h)
          .post('/B', h)
          .put('/C', h)
          .delete('/D', h)
          .patch('/E', h)
          .options('/F', h)
          .all('/G', h);
        app.route('/Books', books);
        app.on('GET', '/H', h);
        app.on(['GET', 'POST'], ['/I', '/ok', ...rest], h);
        app.get(\`/Template\`, h);
        let reassigned = { params: {} };
        app.get('/Let', reassigned);
        const handlerFn = (c) => c.text('ok');
        app.get('/Const', handlerFn);
        app.get('/Imported', importedHandler);
      `,
      options: [{ mustNotMatch: '[A-Z]' }],
      errors: [
        { messageId: 'mustNotMatch', data: { path: '/API', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/A', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/B', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/C', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/D', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/E', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/F', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/G', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/Books', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/H', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/I', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/Template', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/Let', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/Const', pattern: '[A-Z]' } },
        { messageId: 'mustNotMatch', data: { path: '/Imported', pattern: '[A-Z]' } },
      ],
    },
  ],
} satisfies RuleTester.TestCases;
