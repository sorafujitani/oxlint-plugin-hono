import type { ESTree } from '@oxlint/plugins';
import { isMethodCall, unwrapTypeAssertions, type MethodCall } from './ast';
import { ROUTE_METHODS } from './routes';

const INSTANCE_METHODS = new Set([
  ...ROUTE_METHODS,
  'on',
  'use',
  'route',
  'mount',
  'onError',
  'notFound',
]);

export function isNewHono(node: ESTree.Node): boolean {
  return (
    node.type === 'NewExpression' &&
    node.callee.type === 'Identifier' &&
    node.callee.name === 'Hono'
  );
}

export function isHonoMethodCall(node: ESTree.Node): node is MethodCall {
  return (
    isMethodCall(node) &&
    (node.callee.property.name === 'basePath' || INSTANCE_METHODS.has(node.callee.property.name))
  );
}

export function isSameInstanceCall(node: ESTree.Node): node is MethodCall {
  return isMethodCall(node) && INSTANCE_METHODS.has(node.callee.property.name);
}

export function getInstanceRoot(init: ESTree.Expression): ESTree.Node {
  let current = unwrapTypeAssertions(init);
  while (isSameInstanceCall(current)) {
    current = unwrapTypeAssertions(current.callee.object);
  }
  return current;
}
