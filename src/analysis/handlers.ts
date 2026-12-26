import type { ESTree, Context } from '@oxlint/plugins';
import { getStaticString, isMethodCall, unwrapTypeAssertions, type Identifier } from './ast';
import { HANDLER_METHODS } from './routes';
import { findVariable, getConstInitializer, getSingleDefinition, isReassigned } from './scope';

export type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function;

export function isInlineFunction(
  node: ESTree.Node | null | undefined,
): node is FunctionNode & { type: 'ArrowFunctionExpression' | 'FunctionExpression' } {
  return node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression';
}

export function isFunctionNode(node: ESTree.Node | null | undefined): node is FunctionNode {
  return isInlineFunction(node) || node?.type === 'FunctionDeclaration';
}

export function getContextFunction(context: Context, identifier: Identifier) {
  const def = getSingleDefinition(context, identifier);
  if (def?.type !== 'Parameter' || !isFunctionNode(def.node)) return null;
  return def.node.params[0] === def.name ? def.node : null;
}

const resolved = new WeakMap<ESTree.CallExpression, FunctionNode[]>();
const empty: FunctionNode[] = [];

export function resolveHandler(context: Context, node: ESTree.Node): FunctionNode | null {
  const arg = unwrapTypeAssertions(node);
  if (isFunctionNode(arg)) return arg;
  if (arg.type !== 'Identifier') return null;
  const def = getSingleDefinition(context, arg);
  if (def?.type === 'FunctionName') return isFunctionNode(def.node) ? def.node : null;
  const init = getConstInitializer(def);
  const fn = init && unwrapTypeAssertions(init);
  return isFunctionNode(fn) ? fn : null;
}

// Follow local constants, stopping at the value passed to a handler helper or route.
function contextValue(context: Context, node: ESTree.Node) {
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

function passesContext(context: Context, call: ESTree.CallExpression) {
  const callee = contextValue(context, call.callee);
  // In defineHandler(options)(fn), only the outer call receives handlers.
  if (callee.type === 'CallExpression')
    return helperName(context, contextValue(context, callee.callee)) === 'defineHandler';
  const name = helperName(context, callee);
  return name === 'defineHandler' || name === 'composeHandlers';
}

export function createHandlerResolver(context: Context) {
  function toHandlers(node: ESTree.Node): FunctionNode[] {
    const arg = unwrapTypeAssertions(node);
    const fn = resolveHandler(context, arg);
    if (fn) return [fn];
    if (arg.type === 'CallExpression') {
      return arg.arguments.flatMap(toHandlers);
    }
    return [];
  }

  function getHandlerArgs(node: ESTree.CallExpression): ESTree.Argument[] | null {
    if (!isMethodCall(node) || !HANDLER_METHODS.has(node.callee.property.name)) return null;
    const callee = node.callee;
    const args = node.arguments;
    const isHandler = (arg: ESTree.Argument) => resolveHandler(context, arg) !== null;

    if (callee.property.name === 'on') {
      if (args.length < 3 || isHandler(args[0]) || isHandler(args[1])) {
        return null;
      }
      return args.slice(2);
    }

    if (args.length >= 2 && !isHandler(args[0])) return args.slice(1);

    const receiver = unwrapTypeAssertions(callee.object);
    if (receiver.type === 'CallExpression' && getHandlerArgs(receiver)) {
      return args;
    }
    return null;
  }

  return {
    // Unlike arbitrary wrapper arguments, these functions receive the route context.
    getContextHandlers(node: ESTree.CallExpression) {
      const handlers = new Set<FunctionNode>();
      const pending = new Set<ESTree.Node>(getHandlerArgs(node));
      for (const arg of pending) {
        const value = contextValue(context, arg);
        if (isFunctionNode(value)) handlers.add(value);
        else if (value.type === 'CallExpression' && passesContext(context, value)) {
          for (const child of value.arguments) pending.add(child);
        }
      }
      return handlers;
    },
    getHandlers(node: ESTree.CallExpression): FunctionNode[] {
      const cached = resolved.get(node);
      if (cached) return cached;
      const args = getHandlerArgs(node);
      const handlers = args ? args.flatMap(toHandlers) : empty;
      resolved.set(node, handlers);
      return handlers;
    },
  };
}
