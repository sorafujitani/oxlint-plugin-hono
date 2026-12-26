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
import { findVariable, getConstInitializer } from '../../analysis/scope';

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

    function check(call: MethodCall, node: ESTree.Node, path: string) {
      let info = getInstanceInfo(context, call.callee.object);
      const fullPath = mergePath(info.prefix ?? '/', path);
      const messageId = unsupportedRoutePathReason(fullPath);
      if (!messageId) return;

      // A prefix can cause the same failure on several routes. Point to its definition once.
      let source = node;
      while (
        info.basePathCall &&
        info.prefix &&
        unsupportedRoutePathReason(info.prefix, fullPath) === messageId
      ) {
        source = info.basePathCall.arguments[0];
        info = getInstanceInfo(context, info.basePathCall.callee.object);
      }
      if (reported.has(source)) return;
      reported.add(source);
      context.report({ node: source, messageId, data: { path: fullPath } });
    }

    function visit(call: MethodCall, node: ESTree.Node) {
      const path = getStaticString(node);
      if (path !== null) check(call, node, path);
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
          for (const item of items) visit(call, item);
          return;
        }

        const path = getStaticString(first);
        if (path !== null) {
          if (canBeHandler(context, second)) check(call, first, path);
          return;
        }
        if (!resolveHandler(context, first)) return;

        // use(handler) resets the path to '*'. A verb reuses the current path.
        const receiver = unwrapTypeAssertions(call.callee.object);
        if (name === 'use') check(call, first, '*');
        else if (isMethodCall(receiver)) {
          const previous = receiver.callee.property.name;
          if (previous === 'basePath') check(call, first, '/');
          else if (ROUTE_METHODS.has(previous) && receiver.arguments.length === 1) {
            visit(call, receiver.arguments[0]);
          }
        }
      },
    };
  },
};
