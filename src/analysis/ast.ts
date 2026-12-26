import type { ESTree } from '@oxlint/plugins';

export type Identifier = Extract<ESTree.Node, { type: 'Identifier' }>;

type TypeWrapper =
  | ESTree.TSAsExpression
  | ESTree.TSSatisfiesExpression
  | ESTree.TSNonNullExpression
  | ESTree.TSTypeAssertion;

export function typeName(type: ESTree.TSType | null | undefined) {
  if (type?.type !== 'TSTypeReference') return null;
  const name = type.typeName;
  if (name.type === 'TSQualifiedName') return name.right.name;
  return name.type === 'Identifier' ? name.name : null;
}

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

// Follow the same expression outwards when a rule starts at the inner node.
export function withTypeWrappers(node: ESTree.Node): ESTree.Node {
  let current = node;
  while (current.parent && isTypeWrapper(current.parent)) current = current.parent;
  return current;
}

export function argumentItems(arg: ESTree.Argument | undefined) {
  if (!arg) return [];
  const value = unwrapTypeAssertions(arg);
  return value.type === 'ArrayExpression' ? value.elements : [value];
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

export function getStaticString(value: ESTree.Node | null | undefined): string | null {
  if (!value) return null;
  const node = unwrapTypeAssertions(value);
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked ?? null;
  }
  return null;
}

// Optional chains may have TypeScript assertions inside or outside the chain.
export function unwrapChain(node: ESTree.Node): ESTree.Node {
  let value = unwrapTypeAssertions(node);
  while (value.type === 'ChainExpression') value = unwrapTypeAssertions(value.expression);
  return value;
}

export function propertyName(key: ESTree.Node, computed: boolean) {
  return !computed && key.type === 'Identifier' ? key.name : getStaticString(key);
}
