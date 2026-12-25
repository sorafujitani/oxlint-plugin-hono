import type { TSESTree } from '@typescript-eslint/utils';
import {
  isHonoMethodCall,
  isNewHono,
  isSameInstanceCall,
  isTypeWrapper,
  unwrapTypeAssertions,
} from '../../instances';
import { createRule, findVariable } from '../../utils';

type Options = [
  {
    max?: number;
  },
];
type MessageIds = 'tooLongChain';

const DEFAULT_MAX = 8;

export const maxChain = createRule<Options, MessageIds>({
  name: 'max-chain',
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce a maximum number of chained method calls on a single Hono instance',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: {
            type: 'integer',
            minimum: 1,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      tooLongChain:
        'Hono method chain is too long ({{count}} calls). Maximum allowed is {{max}}; split routes with basePath() or route().',
    },
  },
  defaultOptions: [{ max: DEFAULT_MAX }],
  createOnce(context) {
    let max: number;

    function isHonoExpr(expr: TSESTree.Node, depth = 0): boolean {
      if (depth > 20) return false;
      const node = unwrapTypeAssertions(expr);
      if (isNewHono(node)) return true;
      if (node.type === 'Identifier') return isHonoVariable(node, depth + 1);
      return isHonoMethodCall(node) && isHonoExpr(node.callee.object, depth + 1);
    }

    function isHonoVariable(node: TSESTree.Identifier, depth = 0): boolean {
      const variable = findVariable(context.sourceCode.getScope(node), node.name);
      if (!variable || variable.defs.length !== 1) return false;
      const def = variable.defs[0];
      return (
        def.type === 'Variable' &&
        def.parent.kind === 'const' &&
        def.node.id.type === 'Identifier' &&
        def.node.init != null &&
        isHonoExpr(def.node.init, depth)
      );
    }

    return {
      before() {
        max = context.options[0]?.max ?? DEFAULT_MAX;
      },
      CallExpression(node) {
        let top: TSESTree.Node = node;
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

        const calls: TSESTree.Identifier[] = [];
        let current: TSESTree.Node = node;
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
});
