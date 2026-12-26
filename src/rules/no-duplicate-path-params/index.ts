import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { getStaticString, isMethodCall } from '../../analysis/ast';
import { pathParameters } from '../../analysis/paths';
import { HANDLER_METHODS } from '../../analysis/routes';

const PATH_METHODS = new Set([...HANDLER_METHODS, 'use', 'route', 'mount', 'basePath']);

export const noDuplicatePathParams: CreateOnceRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow declaring the same path parameter name twice in a route path',
    },
    schema: [],
    messages: {
      duplicateParam:
        "Route path '{{routePath}}' declares ':{{paramName}}' more than once. Give each path parameter a unique name.",
    },
  },

  createOnce(context) {
    function checkPathNode(node: ESTree.Node) {
      const routePath = getStaticString(node);
      if (!routePath?.startsWith('/') || routePath.indexOf(':') === routePath.lastIndexOf(':'))
        return;

      const seen = new Set<string>();
      const reported = new Set<string>();

      for (const name of pathParameters(routePath)) {
        if (!seen.has(name)) {
          seen.add(name);
          continue;
        }
        if (reported.has(name)) continue;
        reported.add(name);

        context.report({
          node,
          messageId: 'duplicateParam',
          data: { routePath, paramName: name },
        });
      }
    }

    return {
      CallExpression(node) {
        if (!isMethodCall(node)) return;

        const method = node.callee.property.name;
        if (!PATH_METHODS.has(method)) return;

        const pathArg = node.arguments[method === 'on' ? 1 : 0];
        if (!pathArg) return;

        if (pathArg.type === 'ArrayExpression') {
          for (const element of pathArg.elements) {
            if (element) checkPathNode(element);
          }
          return;
        }

        checkPathNode(pathArg);
      },
    };
  },
};
