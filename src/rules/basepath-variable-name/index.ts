import type { CreateOnceRule, ESTree, Variable, FixFn } from '@oxlint/plugins';
import { findVariable, type Identifier } from '../../utils';
import {
  getInstanceRoot,
  isHonoMethodCall,
  isNewHono,
  unwrapTypeAssertions,
} from '../../instances';
import { getStaticString } from '../../paths';

type Options = {
  prefixes?: string[];
  suffixes?: string[];
};

const RESERVED_WORDS = new Set([
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'function',
  'if',
  'import',
  'in',
  'instanceof',
  'new',
  'null',
  'return',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'yield',
  'let',
  'static',
  'implements',
  'interface',
  'package',
  'private',
  'protected',
  'public',
  'arguments',
  'eval',
]);

const IDENTIFIER_PATTERN = /^[\p{L}_$][\p{L}\p{N}_$]*$/u;

function isShorthandValue(identifier: ESTree.Node): boolean {
  let value: ESTree.Node = identifier;
  if (value.parent?.type === 'AssignmentPattern' && value.parent.left === value) {
    value = value.parent;
  }
  const property = value.parent;
  return property?.type === 'Property' && property.shorthand && property.value === value;
}

function upperFirst(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function toExpectedName(path: string): string | null {
  const segments = path.split('/').filter((segment) => segment !== '');
  if (segments.length === 0) return null;
  if (segments.some((segment) => /[:*{}]/.test(segment))) return null;

  const words = segments
    .flatMap((segment) => segment.split(/[^\p{L}\p{N}]+/u))
    .filter((word) => word !== '');
  if (words.length === 0) return null;

  const [first, ...rest] = words;
  const head =
    first === first.toUpperCase()
      ? first.toLowerCase()
      : first.charAt(0).toLowerCase() + first.slice(1);
  const name = head + rest.map(upperFirst).join('');

  if (!IDENTIFIER_PATTERN.test(name) || RESERVED_WORDS.has(name)) return null;
  return name;
}

export const basepathVariableName: CreateOnceRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Enforce that a variable holding a `basePath()` instance is named after its base path',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          prefixes: {
            type: 'array',
            items: { type: 'string', minLength: 1 },
            uniqueItems: true,
          },
          suffixes: {
            type: 'array',
            items: { type: 'string', minLength: 1 },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      mismatch: "Variable '{{name}}' should be named '{{expected}}' to match basePath('{{path}}').",
    },
    defaultOptions: [{ prefixes: [], suffixes: [] }],
  },

  createOnce(context) {
    let prefixes: string[];
    let suffixes: string[];

    function allowedNames(expected: string): Set<string> {
      const names = new Set<string>();
      for (const prefix of ['', ...prefixes]) {
        const body = prefix === '' ? expected : prefix + upperFirst(expected);
        for (const suffix of ['', ...suffixes]) {
          names.add(body + suffix);
        }
      }
      return names;
    }

    function isHonoInstance(node: ESTree.Node, seen: Set<Variable>): boolean {
      const value = unwrapTypeAssertions(node);

      if (isNewHono(value)) return true;
      if (isHonoMethodCall(value)) return isHonoInstance(value.callee.object, seen);
      if (value.type !== 'Identifier') return false;

      const variable = findVariable(context.sourceCode.getScope(value), value.name);
      if (!variable || seen.has(variable) || variable.defs.length !== 1) return false;
      const def = variable.defs[0];
      if (
        def.type !== 'Variable' ||
        def.node.type !== 'VariableDeclarator' ||
        def.node.id.type !== 'Identifier' ||
        !def.node.init
      ) {
        return false;
      }
      const declaredId = def.node.id;
      const reassigned = variable.references.some(
        (reference) => reference.isWrite() && reference.identifier !== declaredId,
      );
      if (reassigned) return false;

      seen.add(variable);
      return isHonoInstance(def.node.init, seen);
    }

    function buildFix(
      declarator: ESTree.VariableDeclarator,
      id: Identifier,
      expected: string,
    ): FixFn | undefined {
      const variable = context.sourceCode
        .getDeclaredVariables(declarator)
        .find((candidate) => candidate.name === id.name);
      if (!variable) return undefined;

      if (variable.defs.length !== 1) return undefined;

      if (declarator.parent.parent?.type === 'ExportNamedDeclaration') return undefined;
      if (
        variable.references.some(
          (reference) => reference.identifier.parent?.type === 'ExportSpecifier',
        )
      ) {
        return undefined;
      }

      const scopes = new Set([
        variable.scope,
        ...variable.references.map((reference) => reference.from),
      ]);
      for (const scope of scopes) {
        if (findVariable(scope, expected)) return undefined;
      }
      const globalScope = context.sourceCode.scopeManager?.globalScope;
      if (globalScope?.through.some((reference) => reference.identifier.name === expected)) {
        return undefined;
      }

      const identifiers = new Set<Identifier | ESTree.JSXIdentifier>([
        id,
        ...variable.references.map((reference) => reference.identifier),
      ]);

      const replacements = [...identifiers]
        .map((identifier) => {
          const start = identifier.range[0];
          const end = start + identifier.name.length;
          const text = isShorthandValue(identifier) ? `${identifier.name}: ${expected}` : expected;
          return { start, end, text };
        })
        .sort((a, b) => a.start - b.start);

      // Overlapping scope edits prevent two renames from introducing the same name.
      const block = variable.scope.block;
      const blockStart = Math.min(block.range[0], ...replacements.map((r) => r.start));
      const blockEnd = Math.max(block.range[1], ...replacements.map((r) => r.end));
      const text = context.sourceCode.text;

      return (fixer) => {
        let output = '';
        let cursor = blockStart;
        for (const { start, end, text: replacement } of replacements) {
          output += text.slice(cursor, start) + replacement;
          cursor = end;
        }
        output += text.slice(cursor, blockEnd);
        return fixer.replaceTextRange([blockStart, blockEnd], output);
      };
    }

    return {
      before() {
        const options = context.options[0] as Options | undefined;
        prefixes = options?.prefixes ?? [];
        suffixes = options?.suffixes ?? [];
      },
      VariableDeclarator(node) {
        if (node.id.type !== 'Identifier' || !node.init) return;

        const basePathCall = getInstanceRoot(node.init);
        if (
          !isHonoMethodCall(basePathCall) ||
          basePathCall.callee.property.name !== 'basePath' ||
          basePathCall.arguments.length !== 1
        )
          return;
        if (!isHonoInstance(basePathCall.callee.object, new Set())) return;

        const path = getStaticString(basePathCall.arguments[0]);
        if (path === null) return;
        const expected = toExpectedName(path);
        if (expected === null) return;

        const name = node.id.name;
        if (allowedNames(expected).has(name)) return;

        context.report({
          node: node.id,
          messageId: 'mismatch',
          data: { name, expected, path },
          fix: buildFix(node, node.id, expected),
        });
      },
    };
  },
};
