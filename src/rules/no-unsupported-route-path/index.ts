import type { Context, CreateOnceRule, ESTree } from '@oxlint/plugins';
import { mergePath } from 'hono/utils/url';
import {
  getStaticString,
  isMethodCall,
  type MethodCall,
  unwrapTypeAssertions,
} from '../../analysis/ast';
import { resolveHandler } from '../../analysis/handlers';
import { getInstanceInfo } from '../../analysis/instances';
import { unsupportedRoutePathReason } from '../../analysis/paths';
import { canBeHandler, ROUTE_METHODS } from '../../analysis/routes';
import { findVariable, getConstInitializer, resolveConstant } from '../../analysis/scope';

// A const array can still be mutated. Only follow a local initializer with one use.
function arrayLiteral(context: Context, node: ESTree.Node) {
  const value = unwrapTypeAssertions(node);
  if (value.type === 'ArrayExpression') return value;
  if (value.type !== 'Identifier') return null;
  const variable = findVariable(context.sourceCode.getScope(value), value.name);
  if (variable?.defs.length !== 1) return null;
  const init = getConstInitializer(variable.defs[0]);
  if (!init || init.range[1] > value.range[0]) return null;
  const array = unwrapTypeAssertions(init);
  if (array.type !== 'ArrayExpression') return null;
  if (variable.references.some((ref) => ref.isRead() && ref.identifier !== value)) return null;
  return array;
}

function expandSpreads(context: Context, items: (ESTree.Argument | null)[]): ESTree.Argument[] {
  return items.flatMap((item) => {
    if (!item) return [];
    if (item.type === 'SpreadElement') {
      const array = arrayLiteral(context, item.argument);
      if (array) return expandSpreads(context, array.elements);
    }
    return [item];
  });
}

export const noUnsupportedRoutePath: CreateOnceRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow route paths rejected by the default Hono 5 router',
    },
    schema: [],
    messages: {
      protoParam:
        "Hono 5 rejects '{{path}}' because it treats ':__proto__' as a reserved parameter. Rename the parameter.",
      optionalAfterWildcard:
        "Hono 5 rejects '{{path}}' because an optional parameter immediately follows a wildcard. Make the parameter required or remove the wildcard.",
    },
  },

  createOnce(context) {
    const reported = new WeakSet<ESTree.Node>();

    function check(call: MethodCall, node: ESTree.Node, implicitPath?: string) {
      let source = resolveConstant(context, node) ?? node;
      const path = implicitPath ?? getStaticString(source);
      if (path === null) return;
      let info = getInstanceInfo(context, call.callee.object);
      const fullPath = mergePath(info.prefix ?? '/', path);
      const messageId = unsupportedRoutePathReason(fullPath);
      if (!messageId) return;

      // A prefix can cause the same failure on several routes. Point to its definition once.
      while (
        info.basePathCall &&
        info.prefix &&
        unsupportedRoutePathReason(info.prefix, fullPath) === messageId
      ) {
        const prefix = info.basePathCall.arguments[0];
        source = resolveConstant(context, prefix) ?? prefix;
        info = getInstanceInfo(context, info.basePathCall.callee.object);
      }
      if (reported.has(source)) return;
      reported.add(source);
      context.report({ node: source, messageId, data: { path: fullPath } });
    }

    return {
      CallExpression(call) {
        if (!isMethodCall(call)) return;
        const name = call.callee.property.name;
        if (!ROUTE_METHODS.has(name) && name !== 'use' && name !== 'on') return;
        const [first, second, third] = call.arguments.some((arg) => arg.type === 'SpreadElement')
          ? expandSpreads(context, call.arguments)
          : call.arguments;
        if (!first) return;
        if (name === 'on') {
          if (!second || !canBeHandler(context, third)) return;
          const methods = arrayLiteral(context, first);
          if (methods && !expandSpreads(context, methods.elements).length) return;
          const paths = arrayLiteral(context, second);
          const items = paths ? expandSpreads(context, paths.elements) : [second];
          for (const item of items) check(call, item);
          return;
        }

        if (!resolveHandler(context, first)) {
          if (canBeHandler(context, second)) check(call, first);
          return;
        }

        // use(handler) resets the path to '*'. A verb reuses the current path.
        if (name === 'use') return check(call, first, '*');
        const receiver = unwrapTypeAssertions(call.callee.object);
        if (!isMethodCall(receiver)) return;
        const previous = receiver.callee.property.name;
        if (previous === 'basePath') return check(call, first, '/');
        if (ROUTE_METHODS.has(previous) && receiver.arguments.length === 1) {
          check(call, receiver.arguments[0]);
        }
      },
    };
  },
};
