import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { staticSegments } from '../../analysis/paths';
import { pathVisitor } from '../../analysis/routes';
import { limitSchema, type LimitOptions } from '../../options';

export const maxPathNameLength: CreateOnceRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce a maximum length for each `/`-separated segment of a route path',
    },
    schema: limitSchema,
    messages: {
      tooLong:
        "Route path segment '{{segment}}' in '{{path}}' is {{length}} characters long. The maximum allowed is {{max}}.",
    },
    defaultOptions: [{ max: 30 }],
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
        max = (context.options[0] as LimitOptions).max;
      },
      CallExpression: pathVisitor(context, check),
    };
  },
};
