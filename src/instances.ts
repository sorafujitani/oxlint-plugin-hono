import type { ESTree } from '@oxlint/plugins';
import type { Identifier } from './utils';

export const ROUTE_METHODS = new Set([
  'get',
  'post',
  'put',
  'delete',
  'options',
  'patch',
  'query',
  'all',
]);

const INSTANCE_METHODS = new Set([
  ...ROUTE_METHODS,
  'on',
  'use',
  'route',
  'mount',
  'onError',
  'notFound',
]);

type TypeWrapper =
  | ESTree.TSAsExpression
  | ESTree.TSSatisfiesExpression
  | ESTree.TSNonNullExpression
  | ESTree.TSTypeAssertion;

export function isTypeWrapper(node: ESTree.Node): node is TypeWrapper {
  return (
    node.type === 'TSAsExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSTypeAssertion'
  );
}

export function unwrapTypeAssertions(node: ESTree.Node): ESTree.Node {
  let current = node;
  while (isTypeWrapper(current)) {
    current = current.expression;
  }
  return current;
}

export function isNewHono(node: ESTree.Node): boolean {
  return (
    node.type === 'NewExpression' &&
    node.callee.type === 'Identifier' &&
    node.callee.name === 'Hono'
  );
}

type MethodCall = ESTree.CallExpression & {
  callee: ESTree.MemberExpression & { property: Identifier };
};

function isMethodCall(node: ESTree.Node): node is MethodCall {
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.property.type === 'Identifier'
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
