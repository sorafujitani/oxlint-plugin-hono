import type { CreateOnceRule } from '@oxlint/plugins';
import { isMethodCall } from '../../analysis/ast';
import { getContextFunction } from '../../analysis/handlers';

const RESPONSE_METHODS = new Set(['json', 'text', 'html', 'redirect', 'body', 'notFound']);

export const noUnusedContextResponse: CreateOnceRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow unused calls to Context response methods',
    },
    schema: [],
    messages: {
      unusedContextResponse:
        'The result of {{methodName}} is not returned or used. This response will not be sent.',
    },
  },

  createOnce(context) {
    return {
      CallExpression(node) {
        if (node.parent.type !== 'ExpressionStatement' || !isMethodCall(node)) return;
        const { object, property } = node.callee;
        if (object.type !== 'Identifier' || !RESPONSE_METHODS.has(property.name)) return;
        if (!getContextFunction(context, object)) return;

        context.report({
          node,
          messageId: 'unusedContextResponse',
          data: { methodName: `${object.name}.${property.name}()` },
        });
      },
    };
  },
};
