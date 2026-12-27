import type { Context, ESTree, Variable } from '@oxlint/plugins';
import { mergePath } from 'hono/utils/url';
import { isMethodCall, unwrapTypeAssertions, type MethodCall } from './ast';
import { ROUTE_METHODS } from './routes';
import { findVariable, isReassigned, resolveString } from './scope';

const INSTANCE_METHODS = new Set([
  ...ROUTE_METHODS,
  'on',
  'use',
  'route',
  'mount',
  'onError',
  'notFound',
]);

export function isNewHono(node: ESTree.Node): boolean {
  return (
    node.type === 'NewExpression' &&
    node.callee.type === 'Identifier' &&
    node.callee.name === 'Hono'
  );
}

export function isHonoMethodCall(node: ESTree.Node): node is MethodCall {
  return (
    isMethodCall(node) &&
    (node.callee.property.name === 'basePath' || INSTANCE_METHODS.has(node.callee.property.name))
  );
}

export function isSameInstanceCall(node: ESTree.Node): node is MethodCall {
  return isMethodCall(node) && INSTANCE_METHODS.has(node.callee.property.name);
}

export function getInstanceRoot(init: ESTree.Expression): ESTree.Node {
  let current = unwrapTypeAssertions(init);
  while (isSameInstanceCall(current)) {
    current = unwrapTypeAssertions(current.callee.object);
  }
  return current;
}

export type InstanceKey = ESTree.Node | Variable;

export function getInstanceKey(context: Context, receiver: ESTree.Node): InstanceKey {
  const node = unwrapTypeAssertions(receiver);
  if (node.type !== 'Identifier') return node;
  return findVariable(context.sourceCode.getScope(node), node.name) ?? node;
}

export function getBasePath(
  context: Context,
  prefix: string | null,
  node: MethodCall,
): string | null {
  if (prefix === null) return null;
  const path = resolveString(context, node.arguments[0]);
  return path === null ? null : mergePath(prefix, path);
}

type InstanceInfo = { isHono: boolean; prefix: string | null; basePathCall?: MethodCall };

const instances = new WeakMap<InstanceKey, InstanceInfo>();
const unknown = { isHono: false, prefix: null };

// Parameter checks can use a local path without proof of a Hono constructor.
// Renaming a variable requires that proof, even when the base path is static.
function resolveInstance(context: Context, key: InstanceKey): InstanceInfo {
  if ('defs' in key) {
    const def = key.defs.length === 1 ? key.defs[0] : null;
    if (
      def?.type !== 'Variable' ||
      def.node.type !== 'VariableDeclarator' ||
      def.node.id.type !== 'Identifier' ||
      !def.node.init
    ) {
      return { isHono: false, prefix: '/' };
    }
    return isReassigned(key, def.node.id) ? unknown : getInstanceInfo(context, def.node.init);
  }

  if (!isHonoMethodCall(key)) return { isHono: isNewHono(key), prefix: '/' };
  const info = getInstanceInfo(context, key.callee.object);
  return key.callee.property.name === 'basePath'
    ? { isHono: info.isHono, prefix: getBasePath(context, info.prefix, key), basePathCall: key }
    : info;
}

export function getInstanceInfo(context: Context, receiver: ESTree.Node): InstanceInfo {
  const key = getInstanceKey(context, receiver);
  const cached = instances.get(key);
  if (cached) return cached;

  instances.set(key, unknown); // Break cycles in aliases.
  const info = resolveInstance(context, key);
  instances.set(key, info);
  return info;
}
