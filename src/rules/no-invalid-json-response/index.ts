import type { Context, CreateOnceRule, Definition, ESTree } from '@oxlint/plugins';
import {
  getStaticString,
  isMethodCall,
  typeName,
  unwrapTypeAssertions,
  withTypeWrappers,
  type Identifier,
} from '../../analysis/ast';
import { isFunctionNode, isDeclaredHandler } from '../../analysis/handlers';
import { getInstanceInfo } from '../../analysis/instances';
import { ROUTE_METHODS } from '../../analysis/routes';
import {
  findVariable,
  getConstInitializer,
  getSingleDefinition,
  isReassigned,
} from '../../analysis/scope';

function isHandlerArgument(context: Context, node: ESTree.Node, index: number): boolean {
  const arg = withTypeWrappers(node);
  const call = arg.parent;
  if (call?.type !== 'CallExpression' || call.callee === arg) return false;
  if (node.type === 'Identifier') {
    const handler = findVariable(context.sourceCode.getScope(node), node.name);
    if (handler?.defs.length !== 1 || isReassigned(handler, handler.defs[0].name)) return false;
  }
  if (call.callee.type === 'Identifier') {
    return index === 0 && call.callee.name === 'createMiddleware';
  }
  if (!isMethodCall(call)) return false;
  const receiver = unwrapTypeAssertions(call.callee.object);
  const init =
    receiver.type === 'Identifier'
      ? getConstInitializer(getSingleDefinition(context, receiver))
      : receiver;
  if (init && unwrapTypeAssertions(init).type === 'ObjectExpression') return false;
  const method = call.callee.property.name;
  if (index === 1) return method === 'onError' && call.arguments[0] === arg;
  if (method === 'on') return call.arguments[0] !== arg && call.arguments[1] !== arg;
  if (
    method === 'use' ||
    method === 'notFound' ||
    method === 'createMiddleware' ||
    method === 'createHandlers'
  )
    return true;
  if (!ROUTE_METHODS.has(method)) return false;
  // A single argument could be a Map key. query() is common on database clients.
  if (call.arguments.length === 1 || method === 'query') {
    return getInstanceInfo(context, call.callee.object).isHono;
  }
  return true;
}

function isContext(context: Context, receiver: Identifier): boolean {
  const variable = findVariable(context.sourceCode.getScope(receiver), receiver.name);
  if (!variable || variable.defs.length !== 1) return false;
  const [def] = variable.defs;
  if (def.type !== 'Parameter' || !isFunctionNode(def.node)) return false;
  const index = def.node.params.findIndex((param) => param === def.name);
  if (index < 0 || index > 1 || isReassigned(variable, def.name)) return false;
  const type = typeName(def.name.typeAnnotation?.typeAnnotation);
  if (type === 'Request' || type === 'Response') return false;
  if (type === 'Context') return true;
  return isDeclaredHandler(
    context,
    def.node,
    (annotation) => {
      const name = typeName(annotation);
      if (index === 1) return name === 'ErrorHandler';
      return name === 'Handler' || name === 'MiddlewareHandler' || name === 'NotFoundHandler';
    },
    (node) => isHandlerArgument(context, node, index),
  );
}

function isTypeOnly({ node, parent }: Definition): boolean {
  return (
    node.type === 'TSTypeAliasDeclaration' ||
    node.type === 'TSInterfaceDeclaration' ||
    (node.type === 'ImportSpecifier' && node.importKind === 'type') ||
    (parent?.type === 'ImportDeclaration' && parent.importKind === 'type')
  );
}

function isGlobal(context: Context, node: ESTree.Node, name: string): boolean {
  if (node.type !== 'Identifier' || node.name !== name) return false;
  // A type-only declaration of Symbol does not shadow the global value.
  const reference = context.sourceCode
    .getScope(node)
    .references.find((ref) => ref.identifier === node);
  return !!reference && (!reference.resolved || reference.resolved.defs.every(isTypeOnly));
}

function isInvalidValue(context: Context, node: ESTree.Node): boolean {
  const value = unwrapTypeAssertions(node);
  switch (value.type) {
    case 'Identifier':
      return isGlobal(context, value, 'undefined');
    case 'UnaryExpression':
      return value.operator === 'void';
    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
      return true;
    case 'ChainExpression':
      return isInvalidValue(context, value.expression);
    case 'CallExpression':
      return isGlobal(context, unwrapTypeAssertions(value.callee), 'Symbol');
    default:
      return false;
  }
}

export const noInvalidJsonResponse: CreateOnceRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow values that cause Hono 5 Context.json() to throw',
    },
    schema: [],
    messages: {
      invalidJsonResponse:
        'Hono 5 throws a TypeError for this JSON response. Return a JSON value or use {{name}}.body(null, 204) for no content.',
    },
  },

  createOnce(context) {
    return {
      CallExpression(node) {
        const callee = unwrapTypeAssertions(node.callee);
        if (callee.type !== 'MemberExpression' || callee.property.type === 'PrivateIdentifier')
          return;
        const method = callee.computed ? getStaticString(callee.property) : callee.property.name;
        if (method !== 'json') return;
        const arg = node.arguments[0];
        if (!arg || !isInvalidValue(context, arg)) return;
        const receiver = unwrapTypeAssertions(callee.object);
        if (receiver.type !== 'Identifier' || !isContext(context, receiver)) return;
        context.report({
          node: arg,
          messageId: 'invalidJsonResponse',
          data: { name: receiver.name },
        });
      },
    };
  },
};
