import type { ESTree, Context } from '@oxlint/plugins';
import { getStaticString, unwrapTypeAssertions } from './ast';
import { findVariable, getConstInitializer, isReassigned } from './scope';

// Follow local constants, stopping at the value passed to a handler helper or route.
export function contextValue(context: Context, node: ESTree.Node) {
  let value = unwrapTypeAssertions(node);
  const seen = new Set<ESTree.Node>();
  while (value.type === 'Identifier' && !seen.has(value)) {
    seen.add(value);
    const variable = findVariable(context.sourceCode.getScope(value), value.name);
    if (!variable) break;
    const defs = variable.defs.filter(
      ({ node }) =>
        node.type !== 'TSTypeAliasDeclaration' &&
        node.type !== 'TSInterfaceDeclaration' &&
        node.type !== 'TSDeclareFunction',
    );
    if (defs.length !== 1) break;
    const [def] = defs;
    if (def.type === 'FunctionName' && !isReassigned(variable, value)) return def.node;
    const init = getConstInitializer(def);
    if (!init) break;
    value = unwrapTypeAssertions(init);
  }
  return value;
}

function helperName(context: Context, node: ESTree.Node): string | null {
  const callee = unwrapTypeAssertions(node);
  const member = callee.type === 'MemberExpression' ? callee : null;
  const binding = member ? unwrapTypeAssertions(member.object) : callee;
  if (binding.type !== 'Identifier') return null;
  const variable = findVariable(context.sourceCode.getScope(binding), binding.name);
  if (!variable) return member ? null : binding.name;
  if (variable.defs.length !== 1) return null;
  const [def] = variable.defs;
  if (
    def.type !== 'ImportBinding' ||
    def.parent?.type !== 'ImportDeclaration' ||
    def.parent.source.value !== 'hono/handler'
  )
    return null;
  if (member) {
    if (def.node.type !== 'ImportNamespaceSpecifier') return null;
    if (member.computed) return getStaticString(member.property);
    return member.property.type === 'Identifier' ? member.property.name : null;
  }
  return def.node.type === 'ImportSpecifier' && def.node.imported.type === 'Identifier'
    ? def.node.imported.name
    : null;
}

export function passesContext(context: Context, call: ESTree.CallExpression) {
  const callee = contextValue(context, call.callee);
  // In defineHandler(options)(fn), only the outer call receives handlers.
  if (callee.type === 'CallExpression')
    return helperName(context, contextValue(context, callee.callee)) === 'defineHandler';
  const name = helperName(context, callee);
  return name === 'defineHandler' || name === 'composeHandlers';
}
