import type { Context, ESTree, Scope, Variable } from '@oxlint/plugins';
import { getStaticString, unwrapTypeAssertions, type Identifier } from './ast';

export function findVariable(scope: Scope, name: string): Variable | null {
  for (let current: Scope | null = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (variable) return variable;
  }
  return null;
}

export function getSingleDefinition(context: Context, node: Identifier) {
  const variable = findVariable(context.sourceCode.getScope(node), node.name);
  return variable?.defs.length === 1 ? variable.defs[0] : null;
}

export function getConstInitializer(
  def: Variable['defs'][number] | null,
): ESTree.Expression | null {
  if (
    def?.type !== 'Variable' ||
    def.node.type !== 'VariableDeclarator' ||
    def.parent?.type !== 'VariableDeclaration' ||
    def.parent.kind !== 'const' ||
    def.node.id.type !== 'Identifier'
  ) {
    return null;
  }
  return def.node.init;
}

export function isReassigned(variable: Variable, id: Identifier): boolean {
  return variable.references.some(
    (reference) => reference.isWrite() && reference.identifier !== id,
  );
}

// Value bindings can share a name with a type or overload signatures.
export function valueDefinition(variable: Variable) {
  const defs = variable.defs.filter(
    ({ node }) =>
      node.type !== 'TSTypeAliasDeclaration' &&
      node.type !== 'TSInterfaceDeclaration' &&
      node.type !== 'TSDeclareFunction',
  );
  return defs.length === 1 ? defs[0] : null;
}

export function resolveConstant(
  context: Context,
  node: ESTree.Node,
  unwrap = unwrapTypeAssertions,
) {
  let value = unwrap(node);
  if (value.type !== 'Identifier') return value;
  const seen = new Set<ESTree.Node>();
  while (value.type === 'Identifier') {
    if (seen.has(value)) return null;
    seen.add(value);
    const variable = findVariable(context.sourceCode.getScope(value), value.name);
    if (!variable) break;
    const init = getConstInitializer(valueDefinition(variable));
    if (!init) break;
    value = unwrap(init);
  }
  return value;
}

export function resolveString(context: Context, node: ESTree.Node | null | undefined) {
  return node ? getStaticString(resolveConstant(context, node)) : null;
}
