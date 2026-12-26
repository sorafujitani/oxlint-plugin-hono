import type { Context, ESTree, Scope, Variable } from '@oxlint/plugins';
import type { Identifier } from './ast';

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
