import type { Context, CreateOnceRule, ESTree } from '@oxlint/plugins';
import { METHOD_NAME_ALL } from 'hono/router';
import { mergePath } from 'hono/utils/url';
import {
  argumentItems,
  isTypeWrapper,
  unwrapTypeAssertions,
  type MethodCall,
} from '../../analysis/ast';
import { isInlineFunction, resolveHandler, runtimeParams } from '../../analysis/handlers';
import {
  getBasePath,
  getInstanceKey,
  isHonoMethodCall,
  isNewHono,
  type InstanceKey,
} from '../../analysis/instances';
import {
  expandOptionalParameter,
  PARAM_SEGMENT,
  splitRoutingPath,
  unsupportedRoutePathReason,
} from '../../analysis/paths';
import { ROUTE_METHODS } from '../../analysis/routes';
import { isReassigned, resolveString } from '../../analysis/scope';

const UNCONDITIONAL_PARENTS = new Set<string>([
  'CallExpression',
  'MemberExpression',
  'ExpressionStatement',
  'VariableDeclarator',
  'VariableDeclaration',
  'ExportNamedDeclaration',
  'ExportDefaultDeclaration',
  'AwaitExpression',
  'ChainExpression',
]);

type RouteEntry = {
  method: string;
  path: string;
  line: number;
  middlewareLike: boolean;
};

type RouteTable = {
  entries: RouteEntry[];
  /** Method → normalized path → first non-middleware registration index. */
  first: Map<string, Map<string, number>>;
  home: ESTree.Node;
};

type InstanceRef = {
  table: RouteTable;
  prefix: string | null;
  path: string | null;
  lastMethods: Set<string>;
};

function createRef(table: RouteTable, prefix: string | null): InstanceRef {
  return { table, prefix, path: '/', lastMethods: new Set() };
}

function setPath(ref: InstanceRef, path: string | null) {
  ref.path = path;
  ref.lastMethods.clear();
}

function matchKey(path: string): string {
  return splitRoutingPath(path)
    .map((segment) => {
      const match = PARAM_SEGMENT.exec(segment);
      if (!match) return segment;
      return `:${match[2] ?? ''}${match[3] ?? ''}`;
    })
    .join('/');
}

// Only an omitted path (undefined) can default to the current path or the wildcard for use().
// A dynamic path (null) makes the current path unknown.
function routePath(context: Context, args: ESTree.Argument[]): string | null | undefined {
  const first = args[0];
  const path = resolveString(context, first);
  if (!first || path !== null) return path;
  const value = unwrapTypeAssertions(first);
  if (args.length === 1 || isInlineFunction(value) || value.type === 'CallExpression')
    return undefined;
  return null;
}

function getHome(node: ESTree.Node): ESTree.Node {
  let current = node.parent;
  while (current) {
    if (
      current.type === 'Program' ||
      current.type === 'BlockStatement' ||
      current.type === 'StaticBlock' ||
      (current.type === 'ArrowFunctionExpression' && current.expression)
    ) {
      return current;
    }
    current = current.parent;
  }
  return node;
}

function runsUnconditionallyIn(node: ESTree.Node, home: ESTree.Node): boolean {
  let current = node.parent;
  while (current) {
    if (current === home) return true;
    if (!UNCONDITIONAL_PARENTS.has(current.type) && !isTypeWrapper(current)) return false;
    current = current.parent;
  }
  return false;
}

export const noDuplicateRoutes: CreateOnceRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow registering the same route (method and path) more than once on a Hono app',
    },
    schema: [],
    messages: {
      duplicateRoute:
        "'{{method}} {{path}}' is already registered on line {{line}}. The handler registered here is unreachable.",
      shadowedByAll:
        "'{{method}} {{path}}' is unreachable because an earlier handler covers all methods on line {{line}}.",
      duplicateMountedRoute:
        "Mounting at '{{mountPath}}' registers '{{method}} {{path}}', which is already registered on line {{line}}.",
    },
  },

  createOnce(context) {
    const refs = new Map<InstanceKey, InstanceRef>();

    function resolveRef(receiver: ESTree.Node) {
      return refs.get(getInstanceKey(context, receiver));
    }

    // Report the earliest conflict only if every expansion is already covered.
    function register(
      table: RouteTable,
      entry: RouteEntry,
      limit = table.entries.length,
    ): RouteEntry | undefined {
      const { method, path, middlewareLike } = entry;
      if (unsupportedRoutePathReason(path)) return;

      const all = table.first.get(METHOD_NAME_ALL);
      let specific = table.first.get(method);
      if (!specific && !middlewareLike) {
        specific = new Map();
        table.first.set(method, specific);
      }

      const index = table.entries.length;
      let earliest = limit;
      let covered = true;
      for (const expanded of expandOptionalParameter(path)) {
        const key = matchKey(expanded);
        const previous = specific?.get(key);
        const first = Math.min(previous ?? limit, all?.get(key) ?? limit);
        if (first >= limit) covered = false;
        earliest = Math.min(earliest, first);
        if (!middlewareLike && previous === undefined) specific!.set(key, index);
      }
      table.entries.push(entry);
      return covered && earliest < limit ? table.entries[earliest] : undefined;
    }

    function addRoute(
      ref: InstanceRef,
      method: string,
      path: string,
      node: MethodCall,
      middlewareLike: boolean,
    ) {
      if (ref.prefix === null) return;

      const fullPath = mergePath(ref.prefix, path);
      const conflict = register(ref.table, {
        method,
        path: fullPath,
        line: node.callee.property.loc.start.line,
        middlewareLike,
      });
      if (conflict) {
        context.report({
          node: node.callee.property,
          messageId:
            conflict.method === METHOD_NAME_ALL && method !== METHOD_NAME_ALL
              ? 'shadowedByAll'
              : 'duplicateRoute',
          data: { method, path: fullPath, line: conflict.line },
        });
      }
    }

    function lastHandler(node: MethodCall) {
      const last = node.arguments.at(-1);
      return last && resolveHandler(context, last);
    }

    function isMiddleware(node: MethodCall): boolean {
      const fn = lastHandler(node);
      return !!fn && runtimeParams(fn).length >= 2;
    }

    function handleRouteMethod(ref: InstanceRef, node: MethodCall) {
      const method = node.callee.property.name.toUpperCase();
      const path = routePath(context, node.arguments);
      if (path === undefined) {
        if (ref.lastMethods.has(method)) return;
      } else {
        setPath(ref, path);
        if (node.arguments.length < 2) return;
      }

      if (ref.path === null) return;
      const middlewareLike = isMiddleware(node);
      addRoute(ref, method, ref.path, node, middlewareLike);
      if (!middlewareLike) ref.lastMethods.add(method);
    }

    function handleOn(ref: InstanceRef, node: MethodCall) {
      const [methodArg, pathArg] = node.arguments;
      const paths = argumentItems(pathArg).map((item) => resolveString(context, item));
      setPath(ref, paths.at(-1) ?? null);
      if (node.arguments.length < 3) return;

      const methods = argumentItems(methodArg).map((m) => resolveString(context, m)?.toUpperCase());
      const middlewareLike = isMiddleware(node);
      for (const path of paths) {
        if (path === null) continue;
        for (const method of methods) {
          if (method !== undefined) addRoute(ref, method, path, node, middlewareLike);
        }
      }
    }

    function handleUse(ref: InstanceRef, node: MethodCall) {
      const path = routePath(context, node.arguments);
      setPath(ref, path === undefined ? '*' : path);
      if (path === undefined || path === null || node.arguments.length < 2) return;
      // Unknown middleware may continue the request. Only index a known terminal handler.
      const fn = lastHandler(node);
      if (fn && runtimeParams(fn).length < 2) addRoute(ref, METHOD_NAME_ALL, path, node, false);
    }

    function handleRoute(ref: InstanceRef, node: MethodCall) {
      const [pathArg, subArg] = node.arguments;
      const mountPath = resolveString(context, pathArg);
      if (mountPath === null || ref.prefix === null || !subArg) return;

      const sub = resolveRef(subArg);
      if (!sub) return;

      const prefix = mergePath(ref.prefix, mountPath);
      // Compare only with routes registered before this mount.
      const limit = ref.table.entries.length;
      const reported = new Set<string>();

      // Freeze the length, not the whole array: sub can share this table.
      const count = sub.table.entries.length;
      for (let i = 0; i < count; i++) {
        const entry = sub.table.entries[i];
        const fullPath = mergePath(prefix, entry.path);
        const conflict = register(ref.table, { ...entry, path: fullPath }, limit);
        const reportKey = `${entry.method} ${fullPath}`;

        if (conflict && !reported.has(reportKey)) {
          reported.add(reportKey);
          context.report({
            node: node.callee.property,
            messageId: 'duplicateMountedRoute',
            data: {
              mountPath,
              method: entry.method,
              path: fullPath,
              line: conflict.line,
            },
          });
        }
      }
    }

    function reset() {
      refs.clear();
    }

    return {
      before: reset,
      after: reset,
      NewExpression(node) {
        if (!isNewHono(node)) return;

        const table: RouteTable = { entries: [], first: new Map(), home: getHome(node) };
        refs.set(node, createRef(table, '/'));
      },

      'CallExpression:exit'(node: ESTree.CallExpression) {
        if (!isHonoMethodCall(node)) return;
        const name = node.callee.property.name;
        const ref = resolveRef(node.callee.object);
        if (!ref) return;

        if (!runsUnconditionallyIn(node, ref.table.home)) {
          setPath(ref, null);
          return;
        }

        if (name === 'basePath') {
          refs.set(node, createRef(ref.table, getBasePath(context, ref.prefix, node)));
          return;
        }

        if (ROUTE_METHODS.has(name)) handleRouteMethod(ref, node);
        else if (name === 'on') handleOn(ref, node);
        else if (name === 'use') handleUse(ref, node);
        else if (name === 'route') handleRoute(ref, node);

        refs.set(node, ref);
      },

      'VariableDeclarator:exit'(node: ESTree.VariableDeclarator) {
        if (!node.init || node.id.type !== 'Identifier') return;

        const ref = resolveRef(node.init);
        if (!ref) return;

        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          if (!isReassigned(variable, node.id)) refs.set(variable, ref);
        }
      },
    };
  },
};
