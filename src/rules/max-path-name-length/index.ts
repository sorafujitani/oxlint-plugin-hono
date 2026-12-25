import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { pathVisitor, splitRoutingPath } from '../../paths';

type Options = {
  max?: number;
};

const DEFAULT_MAX = 30;

function staticSegments(path: string): string[] {
  return splitRoutingPath(path).filter((segment) => !segment.startsWith(':'));
}

export const maxPathNameLength: CreateOnceRule = {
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
    defaultOptions: [{ max: DEFAULT_MAX }],
  },

  createOnce(context) {
    let max: number;

    function check(node: ESTree.Node, path: string) {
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
        const options = context.options[0] as Options | undefined;
        max = options?.max ?? DEFAULT_MAX;
      },
      CallExpression: pathVisitor(context, check),
    };
  },
};
