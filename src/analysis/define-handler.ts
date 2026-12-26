import type { Context, ESTree, VisitorWithHooks } from '@oxlint/plugins';
import { getStaticString, isMethodCall, unwrapTypeAssertions, withTypeWrappers } from './ast';
import { isFunctionNode, resolveHandler, type FunctionNode } from './handlers';
import { findVariable, getConstInitializer, getSingleDefinition, isReassigned } from './scope';

// Optional chains can contain a non-null assertion or be wrapped by one.
export function unwrapChain(node: ESTree.Node): ESTree.Node {
  let value = unwrapTypeAssertions(node);
  while (value.type === 'ChainExpression') value = unwrapTypeAssertions(value.expression);
  return value;
}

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

export function propertyName(key: ESTree.Node, computed: boolean) {
  return !computed && key.type === 'Identifier' ? key.name : getStaticString(key);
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
  const value = unwrapTypeAssertions(arg);
  if (value.type === 'Identifier') {
    const variable = findVariable(context.sourceCode.getScope(value), value.name);
    if (!variable || variable.defs.length !== 1) return null;
    const init = getConstInitializer(variable.defs[0]);
    if (!init) return null;
    const options = unwrapTypeAssertions(init);
    if (options.type !== 'ObjectExpression') return null;
    if (
      variable.references.some(({ identifier }) => {
        // Hono reads response when creating the factory, before later assignments.
        if (identifier.range[0] >= arg.range[0]) return false;
        const prop = member(identifier, 'response');
        if (prop) {
          let target = withTypeWrappers(prop);
          if (target.parent?.type === 'ChainExpression') target = withTypeWrappers(target.parent);
          const operation = target.parent;
          if (operation?.type === 'AssignmentExpression' && operation.left === target) return true;
          // Deletion cannot introduce a schema when the default response was already in use.
          if (operation?.type === 'UnaryExpression' && operation.operator === 'delete')
            return !hasDefaultResponse(context, options);
        }
        const parent = withTypeWrappers(identifier).parent;
        return (
          parent &&
          isMethodCall(parent) &&
          parent.callee.property.name === 'assign' &&
          parent.arguments[0] === withTypeWrappers(identifier)
        );
      })
    )
      return null;
    return options;
  }
  return value.type === 'ObjectExpression' ? value : null;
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
    let value = unwrapTypeAssertions(prop.value);
    const seen = new Set<ESTree.Node>();
    while (value.type === 'Identifier') {
      if (seen.has(value)) return false;
      seen.add(value);
      const init = getConstInitializer(getSingleDefinition(context, value));
      if (!init) break;
      value = unwrapTypeAssertions(init);
    }
    return !isFalsyResponse(context, value);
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

export function isHandlerContext(context: Context, handler: FunctionNode, node: ESTree.Node) {
  const receiver = unwrapAwaited(node);
  if (receiver.type !== 'Identifier') return false;
  const [first, second] = handler.params;
  const arg = first?.type === 'Identifier' && first.name === 'this' ? second : first;
  const param = arg?.type === 'AssignmentPattern' ? arg.left : arg;
  if (param?.type !== 'Identifier') return false;
  const variable = findVariable(context.sourceCode.getScope(receiver), receiver.name);
  return (
    variable?.defs.length === 1 && variable.defs[0].name === param && !isReassigned(variable, param)
  );
}

function isHandlerImport(spec: ESTree.ImportDeclarationSpecifier) {
  if (spec.type === 'ImportNamespaceSpecifier') return true;
  if (spec.type !== 'ImportSpecifier' || spec.importKind === 'type') return false;
  return propertyName(spec.imported, false) === 'defineHandler';
}

export function visitHandlerReturns(
  context: Context,
  matches: (call: ESTree.CallExpression, options: ESTree.ObjectExpression | null) => boolean,
  check: (value: ESTree.Node, handler: FunctionNode) => void,
): VisitorWithHooks {
  const handlers = new Set<FunctionNode>();

  function register(call: ESTree.CallExpression, options: ESTree.ObjectExpression | null) {
    const last = call.arguments.at(-1);
    if (!last) return;
    let candidate = unwrapAwaited(last);
    const seen = new Set<ESTree.Node>();
    while (candidate.type === 'Identifier') {
      if (seen.has(candidate)) return;
      seen.add(candidate);
      const init = getConstInitializer(getSingleDefinition(context, candidate));
      if (!init) break;
      candidate = unwrapAwaited(init);
    }
    const handler = resolveHandler(context, candidate);
    if (!handler || handler.generator || !matches(call, options)) return;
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
        return;
    }
    handlers.add(handler);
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

  function visit(value: ESTree.Node, handler: FunctionNode) {
    check(unwrapAwaited(value), handler);
  }

  return {
    before() {
      handlers.clear();
    },
    after() {
      handlers.clear();
    },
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
