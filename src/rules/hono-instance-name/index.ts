import { getInstanceRoot, isNewHono } from '../../instances';
import { createRule } from '../../utils';

type Options = [
  {
    prefixes?: string[];
    suffixes?: string[];
  },
];
type MessageIds = 'missingPrefix' | 'missingSuffix' | 'noConvention';

function hasPrefix(name: string, prefix: string): boolean {
  if (!name.startsWith(prefix)) return false;
  if (name.length === prefix.length) return true;
  if (!/[\p{L}\p{N}]$/u.test(prefix)) return true;
  return /^[\p{Lu}\p{N}_$]/u.test(name.slice(prefix.length));
}

function formatList(values: string[]): string {
  return values.map((value) => `'${value}'`).join(', ');
}

export const honoInstanceName = createRule<Options, MessageIds>({
  name: 'hono-instance-name',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Enforce a naming convention (prefix and/or suffix) for variables holding a Hono instance',
    },
    schema: [
      {
        type: 'object',
        properties: {
          prefixes: {
            type: 'array',
            items: { type: 'string', minLength: 1 },
            uniqueItems: true,
          },
          suffixes: {
            type: 'array',
            items: { type: 'string', minLength: 1 },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      missingPrefix: "Hono instance '{{name}}' should start with one of: {{prefixes}}.",
      missingSuffix: "Hono instance '{{name}}' should end with one of: {{suffixes}}.",
      noConvention:
        "hono/hono-instance-name is enabled, but neither 'prefixes' nor 'suffixes' is configured, so no naming convention is enforced.",
    },
  },
  defaultOptions: [{ prefixes: [], suffixes: [] }],
  createOnce(context) {
    let prefixes: string[];
    let suffixes: string[];
    let hasConvention: boolean;
    let reportedNoConvention = false;

    return {
      before() {
        prefixes = context.options[0]?.prefixes ?? [];
        suffixes = context.options[0]?.suffixes ?? [];
        hasConvention = prefixes.length > 0 || suffixes.length > 0;
        reportedNoConvention = false;
      },
      VariableDeclarator(node) {
        if (node.id.type !== 'Identifier' || !node.init) return;
        if (!isNewHono(getInstanceRoot(node.init))) return;

        const name = node.id.name;

        if (!hasConvention) {
          if (!reportedNoConvention) {
            reportedNoConvention = true;
            context.report({ node: node.id, messageId: 'noConvention' });
          }
          return;
        }

        if (prefixes.length > 0 && !prefixes.some((prefix) => hasPrefix(name, prefix))) {
          context.report({
            node: node.id,
            messageId: 'missingPrefix',
            data: { name, prefixes: formatList(prefixes) },
          });
        }
        if (suffixes.length > 0 && !suffixes.some((suffix) => name.endsWith(suffix))) {
          context.report({
            node: node.id,
            messageId: 'missingSuffix',
            data: { name, suffixes: formatList(suffixes) },
          });
        }
      },
    };
  },
});
