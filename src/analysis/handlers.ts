import type { ESTree, Context } from '@oxlint/plugins';
import { isMethodCall, isTypeWrapper, unwrapTypeAssertions, type Identifier } from './ast';
import { HANDLER_METHODS } from './routes';
import { getConstInitializer, getSingleDefinition } from './scope';
import { contextValue, passesContext } from './handler-helpers';

export type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function;

// TypeScript erases the leading this parameter before Hono calls the handler.
export function runtimeParams(fn: FunctionNode) {
  const [first] = fn.params;
  return first?.type === 'Identifier' && first.name === 'this' ? fn.params.slice(1) : fn.params;
}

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
  return runtimeParams(def.node)[0] === def.name ? def.node : null;
}

export function isDeclaredHandler(
  context: Context,
  fn: FunctionNode,
  isHandlerType: (type: ESTree.TSType | null | undefined) => boolean,
  isHandlerArgument: (node: ESTree.Node) => boolean,
): boolean {
  let value: ESTree.Node = fn;
  while (value.parent && isTypeWrapper(value.parent)) {
    value = value.parent;
    if (value.type !== 'TSNonNullExpression' && isHandlerType(value.typeAnnotation)) return true;
  }
  if (isHandlerArgument(value)) return true;

  const declaration = fn.type === 'FunctionDeclaration' ? fn : value.parent;
  if (declaration?.type !== 'FunctionDeclaration' && declaration?.type !== 'VariableDeclarator') {
    return false;
  }
  const id = declaration.id;
  if (id?.type !== 'Identifier') return false;
  if (isHandlerType(id.typeAnnotation?.typeAnnotation)) return true;

  const variable = context.sourceCode
    .getDeclaredVariables(declaration)
    .find((v) => v.name === id.name);
  return variable?.references.some((ref) => isHandlerArgument(ref.identifier)) ?? false;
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
