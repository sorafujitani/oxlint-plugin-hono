import type { Context, ESTree } from '@oxlint/plugins';
import { METHODS, METHOD_NAME_ALL_LOWERCASE } from 'hono/router';
import {
  argumentItems,
  getStaticString,
  isMethodCall,
  type MethodCall,
  unwrapTypeAssertions,
} from './ast';
import { getConstInitializer, getSingleDefinition } from './scope';

export const ROUTE_METHODS = new Set<string>([...METHODS, METHOD_NAME_ALL_LOWERCASE]);

// Handler checks also inspect unverified receivers, where query() is often unrelated to Hono.
export const HANDLER_METHODS = new Set([...ROUTE_METHODS, 'on']);
HANDLER_METHODS.delete('query');

export function getPathArgument(call: MethodCall) {
  return call.arguments[call.callee.property.name === 'on' ? 1 : 0];
}

const NON_HANDLER_TYPES = new Set<string>([
  'Literal',
  'TemplateLiteral',
  'ObjectExpression',
  'ArrayExpression',
]);

export function canBeHandler(context: Context, node: ESTree.Argument | undefined): boolean {
  if (!node) return false;
  const value = unwrapTypeAssertions(node);
  if (NON_HANDLER_TYPES.has(value.type)) return false;
  if (value.type !== 'Identifier') return true;

  const init = getConstInitializer(getSingleDefinition(context, value));
  return !init || !NON_HANDLER_TYPES.has(unwrapTypeAssertions(init).type);
}

export function pathVisitor(context: Context, check: (node: ESTree.Node, path: string) => void) {
  function visit(node: ESTree.Node | null | undefined) {
    if (!node) return;
    const path = getStaticString(node);
    if (path !== null) check(node, path);
  }

  return (node: ESTree.CallExpression) => {
    if (!isMethodCall(node)) return;
    const name = node.callee.property.name;
    const args = node.arguments;
    if (ROUTE_METHODS.has(name) || name === 'route') {
      if (args.length < 2) return;
      const path = getStaticString(args[0]);
      if (path !== null && canBeHandler(context, args[1])) check(args[0], path);
    } else if (name === 'on' && args.length >= 3 && canBeHandler(context, args[2])) {
      argumentItems(args[1]).forEach(visit);
    } else if (name === 'basePath' && args.length === 1) {
      visit(args[0]);
    }
  };
}
