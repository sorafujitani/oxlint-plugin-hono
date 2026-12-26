import type { Context, CreateOnceRule, ESTree, VisitorWithHooks } from '@oxlint/plugins';
import {
  isMethodCall,
  isTypeWrapper,
  typeName,
  unwrapTypeAssertions,
  withTypeWrappers,
  type Identifier,
} from '../../analysis/ast';
import { isFunctionNode, type FunctionNode } from '../../analysis/handlers';
import { HANDLER_METHODS } from '../../analysis/routes';
import { getSingleDefinition } from '../../analysis/scope';

function isHandlerType(type: ESTree.TSType | null | undefined) {
  const name = typeName(type);
  return name === 'MiddlewareHandler' || name === 'Handler';
}

function isHandlerArgument(node: ESTree.Node): boolean {
  const call = node.parent;
  if (call?.type !== 'CallExpression' || call.callee === node) return false;
  if (call.callee.type === 'Identifier') return call.callee.name === 'createMiddleware';
  if (!isMethodCall(call)) return false;
  const method = call.callee.property.name;
  if (method === 'on') return call.arguments.length >= 3;
  return method === 'use' || HANDLER_METHODS.has(method);
}

function isDeclaredHandler(context: Context, fn: FunctionNode): boolean {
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

function nextParameter(context: Context, fn: FunctionNode): Identifier | null {
  const [first, second] = fn.params;
  if (second?.type !== 'Identifier') return null;
  const annotation = second.typeAnnotation?.typeAnnotation;
  // Hono calls Next without arguments, even when the parameter is named "next".
  if (
    annotation?.type === 'TSFunctionType' &&
    annotation.params.some((param) => param.type === 'Identifier' && !param.optional)
  )
    return null;

  if (second.name === 'next' || typeName(annotation) === 'Next') return second;
  if (first.type === 'Identifier') {
    if (typeName(first.typeAnnotation?.typeAnnotation) === 'Context') return second;
    if (fn.async && ['c', 'ctx', 'context'].includes(first.name)) return second;
  }
  return isDeclaredHandler(context, fn) ? second : null;
}

function invocation(fn: FunctionNode): ESTree.CallExpression | null {
  const value = withTypeWrappers(fn);
  const call = value.parent;
  if (call?.type !== 'CallExpression' || fn.generator) return null;
  if (call.callee === value) return call;
  if (
    isMethodCall(call) &&
    call.callee.property.name === 'then' &&
    (call.arguments[0] === value || call.arguments[1] === value)
  ) {
    return call;
  }
  return null;
}

const LOOP_TYPES = new Set<string>([
  'WhileStatement',
  'DoWhileStatement',
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
]);

function inLoop(node: ESTree.CallExpression, param: Identifier) {
  for (
    let current: ESTree.Node | null = node.parent;
    current && current !== param.parent;
    current = current.parent
  ) {
    if (LOOP_TYPES.has(current.type)) return true;
  }
  return false;
}

function rejectionHandler(node: ESTree.AwaitExpression) {
  let child: ESTree.Node = node;
  while (child.parent && !isFunctionNode(child)) {
    const parent: ESTree.Node = child.parent;
    if (parent.type === 'TryStatement' && parent.block === child && parent.handler) {
      return parent.handler;
    }
    child = parent;
  }
  return null;
}

type Segment = { id: string; prevSegments: { id: string }[] };

// Track only calls made in this function. A caller's history affects diagnostics,
// but must not flow back through a callback that never calls next().
class Frame {
  readonly active = new Set<string>();
  readonly called = new Set<string>();

  constructor(
    readonly param: Identifier,
    readonly invocation?: ESTree.CallExpression,
  ) {}

  hasCall() {
    for (const id of this.active) {
      if (this.called.has(id)) return true;
    }
    return false;
  }

  markCalled() {
    for (const id of this.active) this.called.add(id);
  }
}

export const noMultipleNext: CreateOnceRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow multiple calls to next() in a single middleware execution path',
    },
    schema: [],
    messages: {
      multipleNext: 'next() should not be called multiple times.',
    },
  },
  createOnce(context) {
    const stack: (Frame | null)[] = [];
    const resumesAfterNext = new WeakSet<ESTree.CallExpression | ESTree.CatchClause>();

    function enter(node: ESTree.Node) {
      if (!isFunctionNode(node)) return null;
      const outer = stack.at(-1);
      if (outer) {
        const call = invocation(node);
        if (call) return outer.active.size ? new Frame(outer.param, call) : null;
      }
      const param = nextParameter(context, node);
      return param ? new Frame(param) : null;
    }

    function reset() {
      stack.length = 0;
    }

    const visitor: VisitorWithHooks = {
      before: reset,
      after: reset,
      'CallExpression:exit'(node) {
        const frame = stack.at(-1);
        if (!frame?.active.size) return;
        if (resumesAfterNext.has(node)) {
          frame.markCalled();
          return;
        }
        const callee = unwrapTypeAssertions(node.callee);
        if (
          callee.type !== 'Identifier' ||
          callee.name !== frame.param.name ||
          getSingleDefinition(context, callee)?.name !== frame.param
        )
          return;

        // Report once per call site, even with multiple active paths in finally.
        const repeated = stack.some((f) => f?.param === frame.param && f.hasCall());
        if (repeated || inLoop(node, frame.param)) {
          context.report({ node, messageId: 'multipleNext' });
        }
        frame.markCalled();
      },
      'AwaitExpression:exit'(node) {
        if (!stack.at(-1)?.hasCall()) return;
        // Oxlint may link only the first potentially throwing expression to catch.
        const handler = rejectionHandler(node);
        if (handler) resumesAfterNext.add(handler);
      },
      CatchClause(node) {
        if (resumesAfterNext.has(node)) stack.at(-1)?.markCalled();
      },
    };

    // Oxlint runs code-path hooks, but VisitorWithHooks only types node callbacks.
    return Object.assign(visitor, {
      onCodePathStart(_codePath: unknown, node: ESTree.Node) {
        stack.push(enter(node));
      },
      onCodePathEnd(path: { returnedSegments: Segment[] }) {
        const frame = stack.pop();
        // Merge after the call, not between mutually exclusive then callbacks.
        if (frame?.invocation && path.returnedSegments.some((s) => frame.called.has(s.id))) {
          resumesAfterNext.add(frame.invocation);
        }
      },
      onCodePathSegmentStart(segment: Segment) {
        const frame = stack.at(-1);
        if (!frame) return;
        frame.active.add(segment.id);
        if (segment.prevSegments.some((prev) => frame.called.has(prev.id))) {
          frame.called.add(segment.id);
        }
      },
      onCodePathSegmentEnd(segment: Segment) {
        stack.at(-1)?.active.delete(segment.id);
      },
    });
  },
};
