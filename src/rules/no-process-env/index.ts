import type { CreateOnceRule, ESTree } from '@oxlint/plugins';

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
    let inHonoHandler = false;

    function isHonoHandler(node: ESTree.Node): boolean {
      if (
        node.type !== 'ArrowFunctionExpression' &&
        node.type !== 'FunctionExpression' &&
        node.type !== 'FunctionDeclaration'
      ) {
        return false;
      }
      return node.params.some((param) => param.type === 'Identifier' && param.name === 'c');
    }

    return {
      before() {
        inHonoHandler = false;
      },
      ':function': (node: ESTree.Node) => {
        if (isHonoHandler(node)) {
          inHonoHandler = true;
        }
      },
      ':function:exit': (node: ESTree.Node) => {
        if (isHonoHandler(node)) {
          inHonoHandler = false;
        }
      },
      MemberExpression(node: ESTree.MemberExpression) {
        if (
          inHonoHandler &&
          node.object.type === 'Identifier' &&
          node.object.name === 'process' &&
          node.property.type === 'Identifier' &&
          node.property.name === 'env'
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
