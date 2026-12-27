import type { CreateOnceRule } from '@oxlint/plugins';
import { isMethodCall, typeName, unwrapTypeAssertions, withTypeWrappers } from '../../analysis/ast';
import { getContextFunction, runtimeParams } from '../../analysis/handlers';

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
        if (!isMethodCall(node) || !RESPONSE_METHODS.has(node.callee.property.name)) return;
        if (withTypeWrappers(node).parent?.type !== 'ExpressionStatement') return;
        const object = unwrapTypeAssertions(node.callee.object);
        if (object.type !== 'Identifier') return;
        const handler = getContextFunction(context, object);
        if (!handler) return;
        const [param] = runtimeParams(handler);
        if (param?.type !== 'Identifier') return;
        const type = typeName(param.typeAnnotation?.typeAnnotation);
        if (type === 'Request' || type === 'Response') return;

        context.report({
          node,
          messageId: 'unusedContextResponse',
          data: { methodName: `${object.name}.${node.callee.property.name}()` },
        });
      },
    };
  },
};
