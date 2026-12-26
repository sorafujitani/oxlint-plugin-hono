import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { unwrapTypeAssertions } from '../../analysis/ast';
import { isFunctionNode } from '../../analysis/handlers';
import { findVariable } from '../../analysis/scope';

export const noProcessEnv: CreateOnceRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow the use of process.env in favor of c.env.',
    },
    schema: [],
    messages: {
      noProcessEnv:
        'Use `c.env` instead of `process.env` inside Hono handlers to maintain platform-agnostic code.',
    },
  },

  createOnce(context) {
    let handlerDepth = 0;

    function isHonoHandler(node: ESTree.Node): boolean {
      if (!isFunctionNode(node)) return false;
      return node.params.some((param) => param.type === 'Identifier' && param.name === 'c');
    }

    return {
      before() {
        handlerDepth = 0;
      },
      ':function': (node: ESTree.Node) => {
        if (isHonoHandler(node)) handlerDepth++;
      },
      ':function:exit': (node: ESTree.Node) => {
        if (isHonoHandler(node)) handlerDepth--;
      },
      MemberExpression(node: ESTree.MemberExpression) {
        if (
          !handlerDepth ||
          node.computed ||
          node.property.type !== 'Identifier' ||
          node.property.name !== 'env'
        )
          return;
        const object = unwrapTypeAssertions(node.object);
        if (
          object.type === 'Identifier' &&
          object.name === 'process' &&
          !findVariable(context.sourceCode.getScope(object), 'process')?.defs.length
        ) {
          context.report({
            node,
            messageId: 'noProcessEnv',
          });
        }
      },
    };
  },
};
