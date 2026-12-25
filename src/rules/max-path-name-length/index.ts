import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../../utils';
import { pathVisitor, splitRoutingPath } from '../../paths';

type Options = [
  {
    max?: number;
  },
];
type MessageIds = 'tooLong';

const DEFAULT_MAX = 30;

function staticSegments(path: string): string[] {
  return splitRoutingPath(path).filter((segment) => !segment.startsWith(':'));
}

export const maxPathNameLength = createRule<Options, MessageIds>({
  name: 'max-path-name-length',
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce a maximum length for each `/`-separated segment of a route path',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: { type: 'integer', minimum: 1 },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      tooLong:
        "Route path segment '{{segment}}' in '{{path}}' is {{length}} characters long. The maximum allowed is {{max}}.",
    },
  },
  defaultOptions: [{ max: DEFAULT_MAX }],
  createOnce(context) {
    let max: number;

    function check(node: TSESTree.Node, path: string) {
      if (path.length <= max) return;
      for (const segment of staticSegments(path)) {
        const length = [...segment].length;
        if (length > max) {
          context.report({
            node,
            messageId: 'tooLong',
            data: { segment, path, length, max },
          });
        }
      }
    }

    return {
      before() {
        max = context.options[0]?.max ?? DEFAULT_MAX;
      },
      CallExpression: pathVisitor(context, check),
    };
  },
});
