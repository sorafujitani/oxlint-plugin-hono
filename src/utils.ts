import type { Scope, Variable, ESTree } from '@oxlint/plugins';

export function findVariable(scope: Scope, name: string): Variable | null {
  for (let current: Scope | null = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (variable) return variable;
  }
  return null;
}

export type Identifier = Extract<ESTree.Node, { type: 'Identifier' }>;
