import type { ESTree, Context } from '@oxlint/plugins';
import { findVariable } from './utils';
import { ROUTE_METHODS, unwrapTypeAssertions } from './instances';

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

const NON_HANDLER_TYPES = new Set<string>([
  'Literal',
  'TemplateLiteral',
  'ObjectExpression',
  'ArrayExpression',
]);

export function splitRoutingPath(path: string): string[] {
  if (!path.includes('{')) return path.split('/');
  const segments: string[] = [];
  let current = '';
  let depth = 0;

  for (const char of path) {
    if (char === '{') depth++;
    else if (char === '}' && depth > 0) depth--;

    if (char === '/' && depth === 0) {
      segments.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  segments.push(current);

  return segments;
}

export function pathVisitor(context: Context, check: (node: ESTree.Node, path: string) => void) {
  function canBeHandler(node: ESTree.Argument | undefined): boolean {
    if (!node) return false;
    const value = unwrapTypeAssertions(node);
    if (NON_HANDLER_TYPES.has(value.type)) return false;
    if (value.type !== 'Identifier') return true;

    const variable = findVariable(context.sourceCode.getScope(value), value.name);
    if (!variable || variable.defs.length !== 1) return true;
    const def = variable.defs[0];
    if (
      def.type !== 'Variable' ||
      def.node.type !== 'VariableDeclarator' ||
      def.parent?.type !== 'VariableDeclaration' ||
      def.parent.kind !== 'const' ||
      def.node.id.type !== 'Identifier' ||
      !def.node.init
    ) {
      return true;
    }
    return !NON_HANDLER_TYPES.has(unwrapTypeAssertions(def.node.init).type);
  }

  function visit(node: ESTree.Node | null | undefined) {
    if (!node) return;
    const path = getStaticString(node);
    if (path !== null) check(node, path);
  }

  return (node: ESTree.CallExpression) => {
    const { callee, arguments: args } = node;
    if (
      callee.type !== 'MemberExpression' ||
      callee.computed ||
      callee.property.type !== 'Identifier'
    )
      return;

    const name = callee.property.name;
    if (ROUTE_METHODS.has(name) || name === 'route') {
      if (args.length < 2) return;
      const path = getStaticString(args[0]);
      if (path !== null && canBeHandler(args[1])) check(args[0], path);
    } else if (name === 'on' && args.length >= 3 && canBeHandler(args[2])) {
      const path = args[1];
      if (path.type === 'ArrayExpression') path.elements.forEach(visit);
      else visit(path);
    } else if (name === 'basePath' && args.length === 1) {
      visit(args[0]);
    }
  };
}
