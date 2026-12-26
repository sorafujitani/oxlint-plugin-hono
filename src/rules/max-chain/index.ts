import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { isTypeWrapper, unwrapTypeAssertions, type Identifier } from '../../analysis/ast';
import { isHonoMethodCall, isNewHono, isSameInstanceCall } from '../../analysis/instances';
import { getConstInitializer, getSingleDefinition } from '../../analysis/scope';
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

    function isHonoExpr(expr: ESTree.Node, depth = 0): boolean {
      if (depth > 20) return false;
      const node = unwrapTypeAssertions(expr);
      if (isNewHono(node)) return true;
      if (node.type === 'Identifier') {
        const init = getConstInitializer(getSingleDefinition(context, node));
        return !!init && isHonoExpr(init, depth + 1);
      }
      return isHonoMethodCall(node) && isHonoExpr(node.callee.object, depth + 1);
    }

    return {
      before() {
        max = (context.options[0] as LimitOptions).max;
      },
      CallExpression(node) {
        let top: ESTree.Node = node;
        while (isTypeWrapper(top.parent)) {
          top = top.parent;
        }
        const parent = top.parent;
        if (
          parent.type === 'MemberExpression' &&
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

        if (!isHonoExpr(current)) return;

        context.report({
          node: calls[calls.length - 1 - max],
          messageId: 'tooLongChain',
          data: { count: calls.length, max },
        });
      },
    };
  },
};
