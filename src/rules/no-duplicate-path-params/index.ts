import type { TSESTree } from '@typescript-eslint/utils';
import { splitRoutingPath } from '../../paths';
import { createRule } from '../../utils';

type Options = [];
type MessageIds = 'duplicateParam';

const PATH_ARG_INDEX: Record<string, number> = {
  get: 0,
  post: 0,
  put: 0,
  patch: 0,
  delete: 0,
  options: 0,
  all: 0,
  use: 0,
  route: 0,
  mount: 0,
  basePath: 0,
  on: 1,
};

const PARAM_SEGMENT = /^:([^{}]+)(?:\{.+\})?$/;

function extractPathParams(path: string): string[] {
  const params: string[] = [];

  for (const segment of splitRoutingPath(path)) {
    const match = PARAM_SEGMENT.exec(segment);
    if (!match) continue;
    params.push(match[1].replace(/\?$/, ''));
  }

  return params;
}

function getRoutePath(node: TSESTree.Node): string | null {
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value.startsWith('/') ? node.value : null;
  }

  if (node.type === 'TemplateLiteral' && node.quasis.length === 1) {
    const cooked = node.quasis[0].value.cooked;
    return cooked && cooked.startsWith('/') ? cooked : null;
  }

  return null;
}

export const noDuplicatePathParams = createRule<Options, MessageIds>({
  name: 'no-duplicate-path-params',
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
  defaultOptions: [],
  createOnce(context) {
    function checkPathNode(node: TSESTree.Node) {
      const routePath = getRoutePath(node);
      if (routePath === null || routePath.indexOf(':') === routePath.lastIndexOf(':')) return;

      const seen = new Set<string>();
      const reported = new Set<string>();

      for (const name of extractPathParams(routePath)) {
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
        if (node.callee.type !== 'MemberExpression' || node.callee.property.type !== 'Identifier')
          return;

        const index = PATH_ARG_INDEX[node.callee.property.name];
        if (index === undefined) return;

        const pathArg = node.arguments[index];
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
});
