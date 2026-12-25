import type { TSESTree } from '@typescript-eslint/utils';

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
  | TSESTree.TSAsExpression
  | TSESTree.TSSatisfiesExpression
  | TSESTree.TSNonNullExpression
  | TSESTree.TSTypeAssertion;

export function isTypeWrapper(node: TSESTree.Node): node is TypeWrapper {
  return (
    node.type === 'TSAsExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSTypeAssertion'
  );
}

export function unwrapTypeAssertions(node: TSESTree.Node): TSESTree.Node {
  let current = node;
  while (isTypeWrapper(current)) {
    current = current.expression;
  }
  return current;
}

export function isNewHono(node: TSESTree.Node): boolean {
  return (
    node.type === 'NewExpression' &&
    node.callee.type === 'Identifier' &&
    node.callee.name === 'Hono'
  );
}

type MethodCall = TSESTree.CallExpression & {
  callee: TSESTree.MemberExpression & { property: TSESTree.Identifier };
};

function isMethodCall(node: TSESTree.Node): node is MethodCall {
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.property.type === 'Identifier'
  );
}

export function isHonoMethodCall(node: TSESTree.Node): node is MethodCall {
  return (
    isMethodCall(node) &&
    (node.callee.property.name === 'basePath' || INSTANCE_METHODS.has(node.callee.property.name))
  );
}

export function isSameInstanceCall(node: TSESTree.Node): node is MethodCall {
  return isMethodCall(node) && INSTANCE_METHODS.has(node.callee.property.name);
}

export function getInstanceRoot(init: TSESTree.Expression): TSESTree.Node {
  let current = unwrapTypeAssertions(init);
  while (isSameInstanceCall(current)) {
    current = unwrapTypeAssertions(current.callee.object);
  }
  return current;
}
