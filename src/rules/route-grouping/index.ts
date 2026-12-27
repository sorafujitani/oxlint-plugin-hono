import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { isMethodCall, unwrapTypeAssertions } from '../../analysis/ast';
import { isNewHono } from '../../analysis/instances';
import { getPathArgument } from '../../analysis/routes';
import { resolveString } from '../../analysis/scope';

type Group = {
  lastPath: string | null;
  lastMethod: Map<string, string>;
};

export const routeGrouping: CreateOnceRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce grouping and ordering of routes by HTTP method and Hono instance',
    },

    schema: [
      {
        type: 'object',
        properties: {
          order: {
            type: 'array',
            items: { type: 'string' },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      routeGroup:
        "Routes for path '{{path}}' on instance '{{instance}}' should be grouped together.",
      methodOrder: "Method '{{method}}' should be before '{{prevMethod}}' for path '{{path}}'.",
      instanceGroup:
        "All routes for '{{instance}}' should be defined together before defining routes for another instance.",
    },
    defaultOptions: [
      { order: ['use', 'all', 'get', 'post', 'put', 'patch', 'delete', 'options', 'on'] },
    ],
  },
  createOnce(context) {
    let order: string[];

    function checkBlock(node: ESTree.BlockStatement | ESTree.Program) {
      const groups = new Map<string, Group>();
      let active: Group | undefined;
      for (const statement of node.body) {
        const declaration =
          statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
        if (declaration?.type === 'VariableDeclaration') {
          for (const { id, init } of declaration.declarations) {
            if (init && isNewHono(unwrapTypeAssertions(init)) && id.type === 'Identifier') {
              groups.set(id.name, { lastPath: null, lastMethod: new Map() });
            }
          }

          continue;
        }

        if (statement.type !== 'ExpressionStatement' || !isMethodCall(statement.expression))
          continue;
        const call = statement.expression;
        const object = unwrapTypeAssertions(call.callee.object);
        if (object.type !== 'Identifier') continue;
        const instance = object.name;
        const group = groups.get(instance);
        if (!group) continue;

        const method = call.callee.property.name;
        const index = order.indexOf(method);
        if (index < 0) continue;
        const path = resolveString(context, getPathArgument(call));
        if (path === null) continue;

        if (active !== group && group.lastPath !== null) {
          context.report({ node: call.callee, messageId: 'instanceGroup', data: { instance } });
        }
        active = group;

        const prevMethod = group.lastMethod.get(path);
        if (prevMethod !== undefined) {
          if (path !== group.lastPath) {
            context.report({
              node: call.callee,
              messageId: 'routeGroup',
              data: { path, instance },
            });
          }
          if (order.indexOf(prevMethod) > index) {
            context.report({
              node: call.callee,
              messageId: 'methodOrder',
              data: { method, prevMethod, path },
            });
          }
        }
        group.lastPath = path;
        group.lastMethod.set(path, method);
      }
    }

    return {
      before() {
        order = (context.options[0] as { order: string[] }).order;
      },
      Program: checkBlock,
      BlockStatement: checkBlock,
    };
  },
};
