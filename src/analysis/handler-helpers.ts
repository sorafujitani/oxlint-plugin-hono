import type { ESTree, Context } from '@oxlint/plugins';
import { getStaticString, unwrapTypeAssertions } from './ast';
import { findVariable, isReassigned, resolveConstant, valueDefinition } from './scope';

export function contextValue(context: Context, node: ESTree.Node) {
  const value = resolveConstant(context, node) ?? node;
  if (value.type !== 'Identifier') return value;
  const variable = findVariable(context.sourceCode.getScope(value), value.name);
  if (!variable) return value;
  const def = valueDefinition(variable);
  return def?.type === 'FunctionName' && !isReassigned(variable, value) ? def.node : value;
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
