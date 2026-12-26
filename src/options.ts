import type { RuleOptionsSchema } from '@oxlint/plugins';

export type LimitOptions = { max: number };

export const maxProperty = { type: 'integer', minimum: 1 } as const;

export const limitSchema = [
  { type: 'object', properties: { max: maxProperty }, additionalProperties: false },
] satisfies RuleOptionsSchema;

export type NameOptions = { prefixes: string[]; suffixes: string[] };

export const stringList = {
  type: 'array',
  items: { type: 'string', minLength: 1 },
  uniqueItems: true,
} as const;

export const nameSchema = [
  {
    type: 'object',
    properties: { prefixes: stringList, suffixes: stringList },
    additionalProperties: false,
  },
] satisfies RuleOptionsSchema;
