import type { ESTree } from '@oxlint/plugins';

export type Identifier = Extract<ESTree.Node, { type: 'Identifier' }>;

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

export type MethodCall = ESTree.CallExpression & {
  callee: ESTree.MemberExpression & { property: Identifier };
};

export function isMethodCall(node: ESTree.Node): node is MethodCall {
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.property.type === 'Identifier'
  );
}

export function getStaticString(node: ESTree.Node | null | undefined): string | null {
  if (!node) return null;
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked ?? null;
  }
  return null;
}
