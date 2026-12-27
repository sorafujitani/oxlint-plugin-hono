import type { CreateOnceRule, Variable } from '@oxlint/plugins';
import { isMethodCall, unwrapTypeAssertions } from '../../analysis/ast';
import { isNewHono } from '../../analysis/instances';
import { HANDLER_METHODS } from '../../analysis/routes';
import { findVariable, resolveString } from '../../analysis/scope';

export const globalMiddlewarePlacement: CreateOnceRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce that global middleware is placed before route definitions.',
    },
    schema: [],
    messages: {
      placeMiddlewareBeforeRoutes:
        "Global middleware (e.g., `app.use(logger)` or `app.use('*', logger)`) should be placed before any route definitions.",
    },
  },

  createOnce(context) {
    const honoInstances = new Map<Variable, boolean>();

    function reset() {
      honoInstances.clear();
    }

    return {
      before: reset,
      after: reset,
      VariableDeclarator(node) {
        if (
          node.init &&
          isNewHono(unwrapTypeAssertions(node.init)) &&
          node.id.type === 'Identifier'
        ) {
          const [variable] = context.sourceCode.getDeclaredVariables(node);
          if (variable) honoInstances.set(variable, false);
        }
      },
      CallExpression(node) {
        if (!isMethodCall(node)) return;
        const object = unwrapTypeAssertions(node.callee.object);
        if (object.type !== 'Identifier') return;
        const variable = findVariable(context.sourceCode.getScope(object), object.name);
        if (!variable) return;
        const routeDefined = honoInstances.get(variable);
        if (routeDefined === undefined) return;

        const propertyName = node.callee.property.name;

        if (propertyName === 'use') {
          const path = resolveString(context, node.arguments[0]);
          const isGlobal = path === null || path === '*' || path === '/*';
          if (isGlobal && routeDefined) {
            context.report({
              node,
              messageId: 'placeMiddlewareBeforeRoutes',
            });
          }
        } else if (
          HANDLER_METHODS.has(propertyName) &&
          !(node.arguments.length === 1 && resolveString(context, node.arguments[0]) !== null)
        ) {
          honoInstances.set(variable, true);
        }
      },
    };
  },
};
