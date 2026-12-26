import type { CreateOnceRule } from '@oxlint/plugins';
import { mergePath } from 'hono/utils/url';
import {
  argumentItems,
  getStaticString,
  type Identifier,
  isMethodCall,
  unwrapTypeAssertions,
  withTypeWrappers,
} from '../../analysis/ast';
import { getContextFunction } from '../../analysis/handlers';
import { getInstanceInfo } from '../../analysis/instances';
import { pathParameters } from '../../analysis/paths';
import { getPathArgument, HANDLER_METHODS } from '../../analysis/routes';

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
    function getRoutePaths(receiver: Identifier): string[] {
      const handler = getContextFunction(context, receiver);
      const route = handler && withTypeWrappers(handler).parent;
      if (!route || !isMethodCall(route)) return [];
      if (!HANDLER_METHODS.has(route.callee.property.name)) return [];

      // Any unknown path could declare the requested name.
      const { prefix } = getInstanceInfo(context, route.callee.object);
      if (prefix === null) return [];
      const paths = [];
      for (const item of argumentItems(getPathArgument(route))) {
        const path = getStaticString(item);
        if (path === null) return [];
        paths.push(mergePath(prefix, path));
      }
      return paths;
    }

    return {
      CallExpression(node) {
        if (!isMethodCall(node) || node.callee.property.name !== 'param') return;
        const req = unwrapTypeAssertions(node.callee.object);
        if (
          req.type !== 'MemberExpression' ||
          req.computed ||
          req.property.type !== 'Identifier' ||
          req.property.name !== 'req'
        )
          return;

        const param = node.arguments[0];
        const paramName = getStaticString(param);
        if (paramName === null) return;

        const receiver = unwrapTypeAssertions(req.object);
        if (receiver.type !== 'Identifier') return;
        const paths = getRoutePaths(receiver);
        if (!paths.length) return;

        const params = new Set(paths.flatMap(pathParameters));
        if (params.has(paramName)) return;
        context.report({
          node: param,
          messageId: 'paramMismatch',
          data: {
            paramName,
            routePath: paths.join(', '),
            expectedParams: [...params].join(', ') || '(none)',
          },
        });
      },
    };
  },
};
