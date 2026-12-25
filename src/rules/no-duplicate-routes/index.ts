import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { ROUTE_METHODS } from '../../instances';
import { getStaticString, splitRoutingPath } from '../../paths';
import { createRule, findVariable } from '../../utils';

type Options = [];
type MessageIds = 'duplicateRoute' | 'shadowedByAll' | 'duplicateMountedRoute';

const METHOD_ALL = 'ALL';

const CHAINABLE_METHODS = new Set(['on', 'use', 'route', 'mount', 'onError', 'notFound']);

const UNCONDITIONAL_PARENTS = new Set<string>([
  'CallExpression',
  'MemberExpression',
  'ExpressionStatement',
  'VariableDeclarator',
  'VariableDeclaration',
  'ExportNamedDeclaration',
  'ExportDefaultDeclaration',
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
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
  strict: boolean;
  entries: RouteEntry[];
  /** Method → normalized path → first non-middleware registration index. */
  first: Map<string, Map<string, number>>;
  home: TSESTree.Node;
};

type InstanceRef = {
  table: RouteTable;
  prefix: string | null;
  path: string | null;
  lastMethods: Set<string>;
};

// Ported from hono/utils/url; see NOTICE.
function mergePath(base: string, sub: string): string {
  const lead = base[0] === '/' ? '' : '/';
  if (sub === '/') return `${lead}${base}`;
  const sep = base[base.length - 1] === '/' ? '' : '/';
  return `${lead}${base}${sep}${sub[0] === '/' ? sub.slice(1) : sub}`;
}

function expandOptionalParameter(path: string): string[] {
  if (!path.endsWith('?') || !path.includes(':')) return [path];

  const results: string[] = [];
  let basePath = '';
  for (const segment of path.split('/')) {
    if (segment !== '' && !segment.includes(':')) {
      basePath += '/' + segment;
    } else if (segment.includes(':')) {
      if (segment.endsWith('?')) {
        results.push(results.length === 0 && basePath === '' ? '/' : basePath);
        basePath += '/' + segment.slice(0, -1);
        results.push(basePath);
      } else {
        basePath += '/' + segment;
      }
    }
  }
  return [...new Set(results)];
}

const PARAM_SEGMENT = /^:([^{}]+)(\{.+\})?$/;

function matchKey(path: string, strict: boolean): string {
  let key = splitRoutingPath(path)
    .map((segment) => {
      const match = PARAM_SEGMENT.exec(segment);
      if (!match) return segment;
      const optional = match[1].endsWith('?') ? '?' : '';
      return `:${match[2] ?? ''}${optional}`;
    })
    .join('/');

  if (!strict && key.length > 1 && key.endsWith('/')) {
    key = key.slice(0, -1);
  }
  return key;
}

function isFunction(
  node: TSESTree.Node,
): node is TSESTree.ArrowFunctionExpression | TSESTree.FunctionExpression {
  return node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression';
}

function startsWithHandler(args: TSESTree.CallExpressionArgument[]): boolean {
  const first = args[0];
  if (!first || getStaticString(first) !== null) return false;
  return isFunction(first) || first.type === 'CallExpression' || args.length === 1;
}

function reportTarget(node: TSESTree.CallExpression): TSESTree.Node {
  return node.callee.type === 'MemberExpression' ? node.callee.property : node;
}

function hasMiddlewareLikeHandler(handlers: TSESTree.Node[]): boolean {
  return handlers.some((handler) => isFunction(handler) && handler.params.length >= 2);
}

function getHome(node: TSESTree.Node): TSESTree.Node {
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

function runsUnconditionallyIn(node: TSESTree.Node, home: TSESTree.Node): boolean {
  let current = node.parent;
  while (current) {
    if (current === home) return true;
    if (!UNCONDITIONAL_PARENTS.has(current.type)) return false;
    current = current.parent;
  }
  return false;
}

export const noDuplicateRoutes = createRule<Options, MessageIds>({
  name: 'no-duplicate-routes',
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
        "'{{method}} {{path}}' is unreachable because 'all()' already handles '{{path}}' on line {{line}}.",
      duplicateMountedRoute:
        "Mounting at '{{mountPath}}' registers '{{method}} {{path}}', which is already registered on line {{line}}.",
    },
  },
  defaultOptions: [],
  createOnce(context) {
    const nodeRefs = new Map<TSESTree.Node, InstanceRef>();
    const variableRefs = new Map<TSESLint.Scope.Variable, InstanceRef>();

    function resolveRef(node: TSESTree.Node): InstanceRef | undefined {
      const direct = nodeRefs.get(node);
      if (direct) return direct;

      if (
        node.type === 'TSNonNullExpression' ||
        node.type === 'TSAsExpression' ||
        node.type === 'TSSatisfiesExpression'
      ) {
        return resolveRef(node.expression);
      }

      if (node.type === 'Identifier') {
        const variable = findVariable(context.sourceCode.getScope(node), node.name);
        return variable ? variableRefs.get(variable) : undefined;
      }

      return undefined;
    }

    // The earliest matching registration wins across all expansions and methods.
    function register(
      table: RouteTable,
      entry: RouteEntry,
      limit = table.entries.length,
    ): RouteEntry | undefined {
      const { method, path, middlewareLike } = entry;
      const all = table.first.get(METHOD_ALL);
      let specific = table.first.get(method);
      if (!specific && !middlewareLike) {
        specific = new Map();
        table.first.set(method, specific);
      }

      const index = table.entries.length;
      let earliest = limit;
      for (const expanded of expandOptionalParameter(path)) {
        const key = matchKey(expanded, table.strict);
        const previous = specific?.get(key);
        earliest = Math.min(earliest, previous ?? limit, all?.get(key) ?? limit);
        if (!middlewareLike && previous === undefined) specific!.set(key, index);
      }
      table.entries.push(entry);
      return earliest < limit ? table.entries[earliest] : undefined;
    }

    function addRoute(
      ref: InstanceRef,
      method: string,
      path: string,
      node: TSESTree.CallExpression,
      middlewareLike: boolean,
    ) {
      if (ref.prefix === null) return;

      const fullPath = mergePath(ref.prefix, path);
      const conflict = register(ref.table, {
        method,
        path: fullPath,
        line: reportTarget(node).loc.start.line,
        middlewareLike,
      });
      if (conflict) {
        context.report({
          node: reportTarget(node),
          messageId:
            conflict.method === METHOD_ALL && method !== METHOD_ALL
              ? 'shadowedByAll'
              : 'duplicateRoute',
          data: { method, path: fullPath, line: conflict.line },
        });
      }
    }

    function handleRouteMethod(ref: InstanceRef, node: TSESTree.CallExpression, name: string) {
      const method = name.toUpperCase();
      const [first, ...rest] = node.arguments;
      let handlers: TSESTree.Node[];
      let path: string | null;

      if (startsWithHandler(node.arguments)) {
        // A repeated method without a path continues the existing handler chain.
        path = ref.path;
        if (path === null || ref.lastMethods.has(method)) return;
        handlers = node.arguments;
      } else {
        path = getStaticString(first);
        ref.path = path;
        ref.lastMethods = new Set();
        if (path === null) return;
        handlers = rest;
      }

      addRoute(ref, method, path, node, hasMiddlewareLikeHandler(handlers));
      ref.lastMethods.add(method);
    }

    function handleOn(ref: InstanceRef, node: TSESTree.CallExpression) {
      const [methodArg, pathArg, ...handlers] = node.arguments;

      const methodNodes = methodArg?.type === 'ArrayExpression' ? methodArg.elements : [methodArg];
      const pathNodes = pathArg?.type === 'ArrayExpression' ? pathArg.elements : [pathArg];

      const methods = methodNodes.map(
        (m) => getStaticString(m ?? undefined)?.toUpperCase() ?? null,
      );
      const paths = pathNodes.map((p) => getStaticString(p ?? undefined));

      ref.lastMethods = new Set();
      ref.path = paths[paths.length - 1] ?? null;

      if (handlers.length === 0) return;
      const middlewareLike = hasMiddlewareLikeHandler(handlers);

      for (const path of paths) {
        if (path === null) continue;
        for (const method of methods) {
          if (method !== null) addRoute(ref, method, path, node, middlewareLike);
        }
      }
    }

    function handleUse(ref: InstanceRef, node: TSESTree.CallExpression) {
      ref.lastMethods = new Set();
      ref.path = startsWithHandler(node.arguments) ? '*' : getStaticString(node.arguments[0]);
    }

    function handleRoute(ref: InstanceRef, node: TSESTree.CallExpression) {
      const [pathArg, subArg] = node.arguments;
      const mountPath = getStaticString(pathArg);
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
            node: reportTarget(node),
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
      nodeRefs.clear();
      variableRefs.clear();
    }

    return {
      before: reset,
      after: reset,
      NewExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'Hono') {
          return;
        }

        const options = node.arguments[0];
        const strict = !(
          options?.type === 'ObjectExpression' &&
          options.properties.some(
            (property) =>
              property.type === 'Property' &&
              !property.computed &&
              property.key.type === 'Identifier' &&
              property.key.name === 'strict' &&
              property.value.type === 'Literal' &&
              property.value.value === false,
          )
        );

        nodeRefs.set(node, {
          table: { strict, entries: [], first: new Map(), home: getHome(node) },
          prefix: '/',
          path: '/',
          lastMethods: new Set(),
        });
      },

      'CallExpression:exit'(node: TSESTree.CallExpression) {
        if (
          node.callee.type !== 'MemberExpression' ||
          node.callee.computed ||
          node.callee.property.type !== 'Identifier'
        ) {
          return;
        }

        const name = node.callee.property.name;
        const isKnown =
          ROUTE_METHODS.has(name) || CHAINABLE_METHODS.has(name) || name === 'basePath';
        if (!isKnown) return;

        const ref = resolveRef(node.callee.object);
        if (!ref) return;

        if (!runsUnconditionallyIn(node, ref.table.home)) {
          ref.path = null;
          ref.lastMethods = new Set();
          return;
        }

        if (name === 'basePath') {
          const path = getStaticString(node.arguments[0]);
          nodeRefs.set(node, {
            table: ref.table,
            prefix: path === null || ref.prefix === null ? null : mergePath(ref.prefix, path),
            path: '/',
            lastMethods: new Set(),
          });
          return;
        }

        if (ROUTE_METHODS.has(name)) handleRouteMethod(ref, node, name);
        else if (name === 'on') handleOn(ref, node);
        else if (name === 'use') handleUse(ref, node);
        else if (name === 'route') handleRoute(ref, node);

        nodeRefs.set(node, ref);
      },

      'VariableDeclarator:exit'(node: TSESTree.VariableDeclarator) {
        if (!node.init || node.id.type !== 'Identifier') return;

        const ref = resolveRef(node.init);
        if (!ref) return;

        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          const reassigned = variable.references.some(
            (reference) => reference.isWrite() && reference.identifier !== node.id,
          );
          if (!reassigned) variableRefs.set(variable, ref);
        }
      },
    };
  },
});
