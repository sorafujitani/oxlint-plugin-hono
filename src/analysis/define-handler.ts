import type { Context, ESTree, VisitorWithHooks } from '@oxlint/plugins';
import {
  isMethodCall,
  propertyName,
  unwrapChain,
  unwrapTypeAssertions,
  withTypeWrappers,
} from './ast';
import { isFunctionNode, resolveHandler, runtimeParams, type FunctionNode } from './handlers';
import { findVariable, isReassigned, resolveConstant } from './scope';

export function unwrapAwaited(node: ESTree.Node): ESTree.Node {
  let result = unwrapChain(node);
  while (result.type === 'AwaitExpression') result = unwrapChain(result.argument);
  return result;
}

function withChain(node: ESTree.Node) {
  let value = withTypeWrappers(node);
  while (value.parent?.type === 'ChainExpression' || value.parent?.type === 'AwaitExpression') {
    value = withTypeWrappers(value.parent);
  }
  return value;
}

function called(node: ESTree.Node) {
  const value = withTypeWrappers(node);
  const parent = value.parent;
  return parent?.type === 'CallExpression' && parent.callee === value ? parent : null;
}

function member(node: ESTree.Node, name: string) {
  const value = withTypeWrappers(node);
  const parent = value.parent;
  if (parent?.type !== 'MemberExpression' || parent.object !== value) return null;
  return propertyName(parent.property, parent.computed) === name ? parent : null;
}

// Follow local aliases without treating a type query as a runtime use.
function usesOf(context: Context, node: ESTree.Node) {
  const uses: ESTree.Node[] = [];
  const pending = new Set([node]);
  for (const current of pending) {
    const value = withChain(current);
    const declaration = value.parent;
    if (
      declaration?.type !== 'VariableDeclarator' ||
      declaration.init !== value ||
      declaration.id.type !== 'Identifier'
    ) {
      uses.push(value);
      continue;
    }
    const [variable] = context.sourceCode.getDeclaredVariables(declaration);
    if (!variable || variable.defs.length !== 1 || isReassigned(variable, declaration.id)) {
      uses.push(value);
      continue;
    }
    if (declaration.parent?.parent?.type === 'ExportNamedDeclaration') uses.push(value);
    for (const ref of variable.references) {
      if (!ref.isRead()) continue;
      let name: ESTree.Node = ref.identifier;
      while (name.parent?.type === 'TSQualifiedName') name = name.parent;
      if (name.parent?.type !== 'TSTypeQuery') pending.add(ref.identifier);
    }
  }
  return uses;
}

export function onlyCustomResponses(context: Context, call: ESTree.CallExpression) {
  // respondWith creates a new handler. The original may still be used on another route.
  const uses = usesOf(context, call);
  return (
    uses.length > 0 &&
    uses.every((use) => {
      if (member(use, 'respondWith')) return true;
      const declaration = use.parent;
      if (declaration?.type !== 'VariableDeclarator' || declaration.id.type !== 'ObjectPattern')
        return false;
      const [prop] = declaration.id.properties;
      return (
        declaration.id.properties.length === 1 &&
        prop.type === 'Property' &&
        propertyName(prop.key, prop.computed) === 'respondWith'
      );
    })
  );
}

function getOptions(context: Context, arg: ESTree.Argument) {
  const options = resolveConstant(context, arg);
  if (options?.type !== 'ObjectExpression') return null;

  // An earlier write through any alias can change the schema seen by the factory.
  for (const use of usesOf(context, options)) {
    if (use.range[0] >= arg.range[0]) continue;
    const prop = member(use, 'response');
    if (prop) {
      let target = withTypeWrappers(prop);
      if (target.parent?.type === 'ChainExpression') target = withTypeWrappers(target.parent);
      const operation = target.parent;
      if (operation?.type === 'AssignmentExpression' && operation.left === target) return null;
      // Deleting an already absent schema cannot change the default response.
      if (
        operation?.type === 'UnaryExpression' &&
        operation.operator === 'delete' &&
        !hasDefaultResponse(context, options)
      )
        return null;
    }
    const ref = withTypeWrappers(use);
    const call = ref.parent;
    if (
      call &&
      isMethodCall(call) &&
      call.callee.property.name === 'assign' &&
      call.arguments[0] === ref
    )
      return null;
  }
  return options;
}

function isFalsyResponse(context: Context, node: ESTree.Node) {
  const value = unwrapTypeAssertions(node);
  return (
    (value.type === 'Literal' && !value.value) ||
    (value.type === 'UnaryExpression' && value.operator === 'void') ||
    (value.type === 'Identifier' &&
      value.name === 'undefined' &&
      !findVariable(context.sourceCode.getScope(value), value.name)?.defs.length)
  );
}

export function hasResponseSchema(context: Context, options: ESTree.ObjectExpression | null) {
  if (!options) return false;
  // A later spread or computed key can override an earlier response property.
  for (let i = options.properties.length - 1; i >= 0; i--) {
    const prop = options.properties[i];
    if (prop.type === 'SpreadElement') return false;
    const name = propertyName(prop.key, prop.computed);
    if (name === null) return false;
    if (name !== 'response') continue;
    if (prop.kind !== 'init') return false;
    const value = resolveConstant(context, prop.value);
    return value !== null && !isFalsyResponse(context, value);
  }
  return false;
}

export function hasDefaultResponse(context: Context, options: ESTree.ObjectExpression | null) {
  if (!options) return true;
  return options.properties.every((prop) => {
    if (prop.type === 'SpreadElement') return false;
    const name = propertyName(prop.key, prop.computed);
    if (name !== 'response') return name !== null;
    return isFalsyResponse(context, prop.value);
  });
}

export function isHandlerContext(
  context: Context,
  handler: FunctionNode,
  node: ESTree.Node,
  property?: string,
): boolean {
  const receiver = unwrapAwaited(node);
  if (property && receiver.type === 'MemberExpression') {
    return (
      propertyName(receiver.property, receiver.computed) === property &&
      isHandlerContext(context, handler, receiver.object)
    );
  }
  if (receiver.type !== 'Identifier') return false;
  const variable = findVariable(context.sourceCode.getScope(receiver), receiver.name);
  if (variable?.defs.length !== 1) return false;
  const binding = variable.defs[0].name;
  if (binding.type !== 'Identifier' || isReassigned(variable, binding)) return false;

  const [first] = runtimeParams(handler);
  const param = first?.type === 'AssignmentPattern' ? first.left : first;
  if (!property) return param === binding;
  return (
    param?.type === 'ObjectPattern' &&
    param.properties.some(
      (field) =>
        field.type === 'Property' &&
        field.value === binding &&
        propertyName(field.key, field.computed) === property,
    )
  );
}

function isHandlerImport(spec: ESTree.ImportDeclarationSpecifier) {
  if (spec.type === 'ImportNamespaceSpecifier') return true;
  if (spec.type !== 'ImportSpecifier' || spec.importKind === 'type') return false;
  return propertyName(spec.imported, false) === 'defineHandler';
}

function finalHandler(context: Context, node: ESTree.Node) {
  const candidate = resolveConstant(context, node, unwrapAwaited);
  if (!candidate) return null;
  const handler = resolveHandler(context, candidate);
  if (!handler || handler.generator) return null;
  if (handler.type === 'FunctionDeclaration' && candidate.type === 'Identifier') {
    // A const alias captures the function at its initializer. Source order
    // cannot tell us when a different function will read or write the binding.
    const scope = context.sourceCode.getScope(candidate);
    const binding = findVariable(scope, candidate.name);
    if (
      binding?.references.some(
        (ref) =>
          ref.isWrite() &&
          (ref.from.variableScope !== scope.variableScope ||
            ref.identifier.range[0] < candidate.range[0]),
      )
    )
      return null;
  }
  return handler;
}

export function visitReturnedMethods(
  context: Context,
  matches: (call: ESTree.CallExpression, options: ESTree.ObjectExpression | null) => boolean,
  check: (
    call: ESTree.CallExpression,
    callee: ESTree.MemberExpression,
    handler: FunctionNode,
  ) => void,
): VisitorWithHooks {
  const handlers = new Set<FunctionNode>();
  const reset = () => handlers.clear();

  function register(call: ESTree.CallExpression, options: ESTree.ObjectExpression | null) {
    const last = call.arguments.at(-1);
    if (!last) return;
    const handler = finalHandler(context, last);
    if (handler && matches(call, options)) handlers.add(handler);
  }

  function inspect(target: ESTree.Node) {
    for (const use of usesOf(context, target)) {
      const helper = called(use);
      if (!helper) continue;
      // defineHandler(...middleware, handler) or defineHandler(options)(...middleware, handler)
      const options = helper.arguments.length === 1 && getOptions(context, helper.arguments[0]);
      if (!options) {
        register(helper, null);
        continue;
      }
      for (const factory of usesOf(context, helper)) {
        const call = called(factory);
        if (call) register(call, options);
      }
    }
  }

  function visit(node: ESTree.Node, handler: FunctionNode) {
    const value = unwrapAwaited(node);
    if (value.type === 'ConditionalExpression') {
      const test = unwrapAwaited(value.test);
      if (test.type !== 'Literal' || test.value) visit(value.consequent, handler);
      if (test.type !== 'Literal' || !test.value) visit(value.alternate, handler);
      return;
    }
    if (value.type === 'LogicalExpression' && value.operator === '??') {
      visit(value.left, handler);
      const left = unwrapAwaited(value.left);
      if (left.type !== 'Literal' || left.value === null) visit(value.right, handler);
      return;
    }
    if (value.type !== 'CallExpression') return;
    const callee = unwrapChain(value.callee);
    if (callee.type === 'MemberExpression') check(value, callee, handler);
  }

  return {
    before: reset,
    after: reset,
    Program(program) {
      // Resolve all references before visiting bodies, including functions declared before use.
      for (const stmt of program.body) {
        if (
          stmt.type !== 'ImportDeclaration' ||
          stmt.source.value !== 'hono/handler' ||
          stmt.importKind === 'type'
        )
          continue;
        for (const spec of stmt.specifiers) {
          if (!isHandlerImport(spec)) continue;
          const namespace = spec.type === 'ImportNamespaceSpecifier';
          const [variable] = context.sourceCode.getDeclaredVariables(spec);
          if (!variable) continue;
          for (const ref of variable.references) {
            const target = namespace ? member(ref.identifier, 'defineHandler') : ref.identifier;
            if (target) inspect(target);
          }
        }
      }
    },
    ArrowFunctionExpression(node) {
      if (handlers.has(node) && node.body.type !== 'BlockStatement') visit(node.body, node);
    },
    ReturnStatement(node) {
      if (!handlers.size || !node.argument) return;
      let owner: ESTree.Node | null = node.parent;
      while (owner && !isFunctionNode(owner)) owner = owner.parent;
      if (owner && handlers.has(owner)) visit(node.argument, owner);
    },
  };
}
