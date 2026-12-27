import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { mergePath } from 'hono/utils/url';
import { argumentItems, isMethodCall } from '../../analysis/ast';
import { getInstanceInfo } from '../../analysis/instances';
import { pathParameters } from '../../analysis/paths';
import { getPathArgument, HANDLER_METHODS } from '../../analysis/routes';
import { resolveString } from '../../analysis/scope';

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
    function checkPathNode(node: ESTree.Node, receiver: ESTree.Node) {
      const path = resolveString(context, node);
      if (!path?.startsWith('/') || !path.includes(':')) return;
      const prefix = getInstanceInfo(context, receiver).prefix ?? '/';
      // Skip parsing when the entire route has only one possible parameter.
      if (!prefix.includes(':') && path.indexOf(':') === path.lastIndexOf(':')) return;

      // A duplicate within the prefix is reported at the basePath() call itself.
      const seen = new Set(pathParameters(prefix));
      const reported = new Set<string>();

      for (const name of pathParameters(path)) {
        if (!seen.has(name)) {
          seen.add(name);
          continue;
        }
        if (reported.has(name)) continue;
        reported.add(name);

        context.report({
          node,
          messageId: 'duplicateParam',
          data: { routePath: mergePath(prefix, path), paramName: name },
        });
      }
    }

    return {
      CallExpression(node) {
        if (!isMethodCall(node)) return;

        const method = node.callee.property.name;
        if (!PATH_METHODS.has(method)) return;
        if (method !== 'basePath' && node.arguments.length < 2) return;

        for (const path of argumentItems(getPathArgument(node))) {
          if (path) checkPathNode(path, node.callee.object);
        }
      },
    };
  },
};
