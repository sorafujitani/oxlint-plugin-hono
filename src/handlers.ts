import type { ESTree, Context } from '@oxlint/plugins';
import { findVariable, type Identifier } from './utils';

const ROUTE_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'options', 'all', 'on']);

export type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function;

function isFunctionNode(node: ESTree.Node | null | undefined): node is FunctionNode {
  return (
    node?.type === 'ArrowFunctionExpression' ||
    node?.type === 'FunctionExpression' ||
    node?.type === 'FunctionDeclaration'
  );
}

const resolved = new WeakMap<ESTree.CallExpression, FunctionNode[]>();
const empty: FunctionNode[] = [];

export function createHandlerResolver(context: Context) {
  function resolveIdentifier(node: Identifier): FunctionNode | null {
    const variable = findVariable(context.sourceCode.getScope(node), node.name);
    if (!variable || variable.defs.length !== 1) return null;
    const def = variable.defs[0];
    if (def.type === 'FunctionName') {
      return isFunctionNode(def.node) ? def.node : null;
    }
    if (
      def.type === 'Variable' &&
      def.node.type === 'VariableDeclarator' &&
      def.parent?.type === 'VariableDeclaration' &&
      def.parent.kind === 'const' &&
      def.node.id.type === 'Identifier' &&
      isFunctionNode(def.node.init)
    ) {
      return def.node.init;
    }
    return null;
  }

  function toFunction(arg: ESTree.Node): FunctionNode | null {
    if (isFunctionNode(arg)) return arg;
    if (arg.type === 'Identifier') return resolveIdentifier(arg);
    return null;
  }

  function toHandlers(arg: ESTree.Node): FunctionNode[] {
    const fn = toFunction(arg);
    if (fn) return [fn];
    if (arg.type === 'CallExpression') {
      return arg.arguments.flatMap(toHandlers);
    }
    return [];
  }

  function getHandlerArgs(node: ESTree.CallExpression): ESTree.Argument[] | null {
    const callee = node.callee;
    if (
      callee.type !== 'MemberExpression' ||
      callee.computed ||
      callee.property.type !== 'Identifier' ||
      !ROUTE_METHODS.has(callee.property.name)
    ) {
      return null;
    }
    const args = node.arguments;
    const isHandler = (arg: ESTree.Argument) => toFunction(arg) !== null;

    if (callee.property.name === 'on') {
      if (args.length < 3 || isHandler(args[0]) || isHandler(args[1])) {
        return null;
      }
      return args.slice(2);
    }

    if (args.length >= 2 && !isHandler(args[0])) return args.slice(1);

    const receiver = callee.object;
    if (receiver.type === 'CallExpression' && getHandlerArgs(receiver)) {
      return args;
    }
    return null;
  }

  return {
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
