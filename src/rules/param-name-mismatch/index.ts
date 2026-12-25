import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../../utils';

type Options = [];
type MessageIds = 'paramMismatch';

const TARGET_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'all'];

function getRouteParams(path: string): string[] {
  const params: string[] = [];
  const regex = /:([a-zA-Z0-9_]+)(\?)?/g;
  let match;
  while ((match = regex.exec(path)) !== null) {
    params.push(match[1]);
  }
  return params;
}

function isParamCall(node: TSESTree.CallExpression, contextName: string): boolean {
  const { callee } = node;
  return (
    callee.type === 'MemberExpression' &&
    callee.property.type === 'Identifier' &&
    callee.property.name === 'param' &&
    callee.object.type === 'MemberExpression' &&
    callee.object.property.type === 'Identifier' &&
    callee.object.property.name === 'req' &&
    callee.object.object.type === 'Identifier' &&
    callee.object.object.name === contextName
  );
}

export const paramNameMismatch = createRule<Options, MessageIds>({
  name: 'param-name-mismatch',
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
  defaultOptions: [],
  createOnce(context) {
    function validateHandler(
      handlerNode: TSESTree.Node,
      contextParamName: string,
      definedParams: string[],
      routePath: string,
    ) {
      function visit(node: TSESTree.Node) {
        if (node.type === 'CallExpression' && isParamCall(node, contextParamName)) {
          const param = node.arguments[0];
          if (
            param?.type === 'Literal' &&
            typeof param.value === 'string' &&
            !definedParams.includes(param.value)
          ) {
            context.report({
              node: param,
              messageId: 'paramMismatch',
              data: {
                paramName: param.value,
                routePath,
                expectedParams: definedParams.length > 0 ? definedParams.join(', ') : '(none)',
              },
            });
          }
        }

        type Child = TSESTree.Node | (TSESTree.Node | null)[] | null | undefined;
        // SAFETY: visitorKeys selects only child nodes and lists.
        const children = node as unknown as Record<string, Child>;
        for (const key of context.sourceCode.visitorKeys[node.type] ?? []) {
          const child = children[key];
          if (!child) continue;
          if (Array.isArray(child)) {
            for (const item of child) {
              if (item) visit(item);
            }
          } else {
            visit(child);
          }
        }
      }

      visit(handlerNode);
    }

    return {
      CallExpression(node) {
        const { callee } = node;
        if (
          callee.type !== 'MemberExpression' ||
          callee.property.type !== 'Identifier' ||
          !TARGET_METHODS.includes(callee.property.name) ||
          node.arguments.length < 2
        )
          return;

        const path = node.arguments[0];
        if (path.type !== 'Literal' || typeof path.value !== 'string') return;
        const definedParams = getRouteParams(path.value);

        for (let i = 1; i < node.arguments.length; i++) {
          const handler = node.arguments[i];
          if (handler.type !== 'ArrowFunctionExpression' && handler.type !== 'FunctionExpression')
            continue;
          const contextParam = handler.params[0];
          if (contextParam?.type !== 'Identifier') continue;
          validateHandler(handler.body, contextParam.name, definedParams, path.value);
        }
      },
    };
  },
});
