import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { mergePath } from 'hono/utils/url';
import {
  argumentItems,
  type MethodCall,
  isMethodCall,
  unwrapTypeAssertions,
} from '../../analysis/ast';
import {
  createHandlerResolver,
  type FunctionNode,
  getContextFunction,
} from '../../analysis/handlers';
import { getInstanceInfo } from '../../analysis/instances';
import { pathParameters } from '../../analysis/paths';
import { getPathArgument, HANDLER_METHODS } from '../../analysis/routes';
import { resolveString } from '../../analysis/scope';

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
    const { getContextHandlers } = createHandlerResolver(context);
    const routes: MethodCall[] = [];
    const reads = new Map<FunctionNode, { param: ESTree.Argument; paramName: string }[]>();

    function reset() {
      routes.length = 0;
      reads.clear();
    }

    function getRoutePaths(route: MethodCall): string[] {
      // Any unknown path could declare the requested name.
      const { prefix } = getInstanceInfo(context, route.callee.object);
      if (prefix === null) return [];
      const paths = [];
      for (const item of argumentItems(getPathArgument(route))) {
        const path = resolveString(context, item);
        if (path === null) return [];
        paths.push(mergePath(prefix, path));
      }
      return paths;
    }

    function checkRoute(route: MethodCall) {
      const paths = getRoutePaths(route);
      if (!paths.length) return;
      const params = new Set(paths.flatMap(pathParameters));
      for (const handler of getContextHandlers(route)) {
        for (const { param, paramName } of reads.get(handler) ?? []) {
          if (params.has(paramName)) continue;
          context.report({
            node: param,
            messageId: 'paramMismatch',
            data: {
              paramName,
              routePath: paths.join(', '),
              expectedParams: [...params].join(', ') || '(none)',
            },
          });
        }
      }
    }

    return {
      before: reset,
      after: reset,
      CallExpression(node) {
        if (!isMethodCall(node)) return;
        const method = node.callee.property.name;
        if (method !== 'param') {
          if (HANDLER_METHODS.has(method)) routes.push(node);
          return;
        }
        const req = unwrapTypeAssertions(node.callee.object);
        if (
          req.type !== 'MemberExpression' ||
          req.computed ||
          req.property.type !== 'Identifier' ||
          req.property.name !== 'req'
        )
          return;

        const param = node.arguments[0];
        const paramName = resolveString(context, param);
        if (paramName === null) return;

        const receiver = unwrapTypeAssertions(req.object);
        if (receiver.type !== 'Identifier') return;
        const handler = getContextFunction(context, receiver);
        if (!handler) return;
        const entries = reads.get(handler) ?? [];
        entries.push({ param, paramName });
        reads.set(handler, entries);
      },
      'Program:exit'() {
        if (reads.size) routes.forEach(checkRoute);
      },
    };
  },
};
