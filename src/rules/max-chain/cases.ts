import type { RuleTester } from 'oxlint/plugins-dev';

const gets = (n: number) =>
  Array.from({ length: n }, (_, i) => `.get('/p${i}', (c) => c.text('${i}'))`).join('');

export default {
  valid: [
    "const a = b; const b = a; a.get('/', h).post('/', h);",
    `const app = new Hono()${gets(8)};`,
    `
      const users = new Hono().basePath('/users')${gets(5)};
      const posts = new Hono().basePath('/posts')${gets(5)};
      const app = new Hono().route('/', users).route('/', posts);
    `,
    `
      const app = new Hono();
      app.get('/a', h);
      app.get('/b', h);
      app.get('/c', h);
    `,
    `const x = list.map(a).filter(b).map(c).filter(d).map(e).filter(f).map(g).filter(h).map(i);`,
    `const x = builder${gets(12)};`,
    `const api = new Hono().basePath('/api')${gets(8)};`,
    {
      code: `const app = new Hono()${gets(2)};`,
      options: [{ max: 2 }],
    },
  ],
  invalid: [
    {
      code: `const a0 = new Hono(); ${Array.from({ length: 25 }, (_, i) => `const a${i + 1} = a${i};`).join(' ')} a25${gets(9)};`,
      errors: [{ messageId: 'tooLongChain' }],
    },
    {
      code: `const app = new Hono()${gets(9)};`,
      errors: [{ messageId: 'tooLongChain', data: { count: 9, max: 8 } }],
    },
    {
      code: `export const app = new Hono().use(a).use(b).post('/x', h).use(c).get('/y', h).get('/z', h).use(d).get('/w', h).route('/v', sub);`,
      errors: [{ messageId: 'tooLongChain', data: { count: 9, max: 8 } }],
    },
    {
      code: `const app = new Hono()${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    {
      code: `const app = (new Hono()${gets(2)} as Hono)${gets(2)};`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 4, max: 3 } }],
    },
    {
      code: `const api = new Hono().basePath('/api')${gets(9)};`,
      errors: [{ messageId: 'tooLongChain', data: { count: 9, max: 8 } }],
    },
    {
      code: `const api = new Hono().use(a).basePath('/api')${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    {
      code: `const api = new Hono().basePath('/api'); api${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    {
      code: `const app = new Hono().basePath('/api'); app${gets(9)};`,
      errors: [{ messageId: 'tooLongChain', data: { count: 9, max: 8 } }],
    },
    {
      code: `const app = new Hono().use(h); app${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    {
      code: `const app = (new Hono().use(h).get('/a', h) as Hono); app${gets(3)};`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 2 } }],
    },
    {
      code: `(new Hono().get('/a', h).get('/b', h) as Hono).get('/c', h);`,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 3, max: 1 }, line: 1, column: 25 }],
    },
    {
      code: `const app = (new Hono()${gets(4)} as Hono).get('/last', h);`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 5, max: 3 } }],
    },
    {
      code: `const app = (new Hono()${gets(4)}!).get('/last', h);`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 5, max: 3 } }],
    },
    {
      code: `const app = new Hono(); app${gets(4)};`,
      options: [{ max: 3 }],
      errors: [{ messageId: 'tooLongChain', data: { count: 4, max: 3 } }],
    },
    {
      code: `const app = new Hono().get('/a', (c) => { const sub = new Hono()${gets(3)}; return c.text('') })${gets(2)};`,
      options: [{ max: 2 }],
      errors: [
        { messageId: 'tooLongChain', data: { count: 3, max: 2 } },
        { messageId: 'tooLongChain', data: { count: 3, max: 2 } },
      ],
    },
  ],
} satisfies RuleTester.TestCases;
