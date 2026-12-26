import type { RuleTester } from 'oxlint/plugins-dev';

export default {
  valid: [
    "throw new Error('constructor');",
    `throw new Error('Something went wrong');`,
    `throw new Error('Database connection failed');`,
    `throw new Error('Invalid input');`,

    `import { HTTPException } from 'hono/http-exception'; throw new HTTPException(404, { message: 'Not Found' });`,
    `throw new HTTPException(401, { message: 'Unauthorized' });`,

    `const msg = 'Not Found'; throw new Error(msg);`,
    `throw new Error('Not ' + 'Found');`,
  ],
  invalid: [
    {
      code: `throw new Error('Not Found');`,
      errors: [
        {
          line: 1,
          column: 6,
          endColumn: 28,
          message:
            'Prefer using HTTPException(404, { message: "Not Found" }) instead of throwing a generic Error with HTTP status message.',
        },
      ],
    },
    {
      code: `throw new Error('Unauthorized');`,
      errors: [
        {
          message:
            'Prefer using HTTPException(401, { message: "Unauthorized" }) instead of throwing a generic Error with HTTP status message.',
        },
      ],
    },
    {
      code: `throw new Error('Bad Request');`,
      errors: [
        {
          message:
            'Prefer using HTTPException(400, { message: "Bad Request" }) instead of throwing a generic Error with HTTP status message.',
        },
      ],
    },
    {
      code: `throw new Error('Internal Server Error');`,
      errors: [
        {
          message:
            'Prefer using HTTPException(500, { message: "Internal Server Error" }) instead of throwing a generic Error with HTTP status message.',
        },
      ],
    },
    {
      code: `throw new Error('not found');`,
      errors: [
        {
          message:
            'Prefer using HTTPException(404, { message: "not found" }) instead of throwing a generic Error with HTTP status message.',
        },
      ],
    },
  ],
} satisfies RuleTester.TestCases;
