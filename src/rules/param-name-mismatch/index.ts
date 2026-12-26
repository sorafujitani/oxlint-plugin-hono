import type { CreateOnceRule } from '@oxlint/plugins';
import { getStaticString, isMethodCall } from '../../analysis/ast';
import { getContextFunction } from '../../analysis/handlers';
import { pathParameters } from '../../analysis/paths';
import { HANDLER_METHODS } from '../../analysis/routes';

export const paramNameMismatch: CreateOnceRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Ensure param name in c.req.param() matches the route definition',
    },
    schema: [],
    messages: {
      paramMismatch:
        "Parameter '{{paramName}}' is not defined in the route path '{{routePath}}'. Expected one of: {{expectedParams}}",
    },
  },

  createOnce(context) {
    return {
      CallExpression(node) {
        if (!isMethodCall(node) || node.callee.property.name !== 'param') return;
        const req = node.callee.object;
        if (
          req.type !== 'MemberExpression' ||
          req.computed ||
          req.property.type !== 'Identifier' ||
          req.property.name !== 'req' ||
          req.object.type !== 'Identifier'
        )
          return;

        const param = node.arguments[0];
        const paramName = getStaticString(param);
        if (paramName === null) return;

        const handler = getContextFunction(context, req.object);
        const route = handler?.parent;
        if (!route || !isMethodCall(route)) return;
        const method = route.callee.property.name;
        if (!HANDLER_METHODS.has(method)) return;
        const routePath = getStaticString(route.arguments[method === 'on' ? 1 : 0]);
        if (routePath === null) return;

        const params = pathParameters(routePath);
        if (params.includes(paramName)) return;
        context.report({
          node: param,
          messageId: 'paramMismatch',
          data: { paramName, routePath, expectedParams: params.join(', ') || '(none)' },
        });
      },
    };
  },
};
