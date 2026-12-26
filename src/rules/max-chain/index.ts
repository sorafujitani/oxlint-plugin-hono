import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { withTypeWrappers, unwrapTypeAssertions, type Identifier } from '../../analysis/ast';
import { getInstanceInfo, isSameInstanceCall } from '../../analysis/instances';
import { limitSchema, type LimitOptions } from '../../options';

export const maxChain: CreateOnceRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce a maximum number of chained method calls on a single Hono instance',
    },
    schema: limitSchema,
    messages: {
      tooLongChain:
        'Hono method chain is too long ({{count}} calls). Maximum allowed is {{max}}; split routes with basePath() or route().',
    },
    defaultOptions: [{ max: 8 }],
  },

  createOnce(context) {
    let max: number;

    return {
      before() {
        max = (context.options[0] as LimitOptions).max;
      },
      CallExpression(node) {
        const top = withTypeWrappers(node);
        const parent = top.parent;
        if (
          parent?.type === 'MemberExpression' &&
          parent.object === top &&
          isSameInstanceCall(parent.parent)
        ) {
          return;
        }

        const calls: Identifier[] = [];
        let current: ESTree.Node = node;
        while (isSameInstanceCall(current)) {
          calls.push(current.callee.property);
          current = unwrapTypeAssertions(current.callee.object);
        }
        if (calls.length <= max) return;

        if (!getInstanceInfo(context, current).isHono) return;

        context.report({
          node: calls[calls.length - 1 - max],
          messageId: 'tooLongChain',
          data: { count: calls.length, max },
        });
      },
    };
  },
};
