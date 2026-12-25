import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { pathVisitor, splitRoutingPath } from '../../paths';

type Options = {
  mustMatch?: string;
  mustNotMatch?: string;
  disallowedWords?: string[];
};

function toWords(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word !== '')
    .map((word) => word.toLowerCase());
}

function segmentWords(path: string): string[][] {
  return splitRoutingPath(path)
    .filter((segment) => !segment.startsWith(':'))
    .map(toWords)
    .filter((words) => words.length > 0);
}

function containsSequence(haystack: string[], needle: string[]): boolean {
  if (needle.length === 0 || needle.length > haystack.length) return false;
  for (let i = 0; i + needle.length <= haystack.length; i++) {
    if (needle.every((word, j) => haystack[i + j] === word)) return true;
  }
  return false;
}

export const validRoutePath: CreateOnceRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce naming conventions on route paths with patterns and disallowed words',
    },
    schema: [
      {
        type: 'object',
        properties: {
          mustMatch: { type: 'string' },
          mustNotMatch: { type: 'string' },
          disallowedWords: {
            type: 'array',
            items: { type: 'string', minLength: 1 },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      disallowedWord: "Route path '{{path}}' contains the disallowed word '{{word}}'.",
      mustNotMatch: "Route path '{{path}}' must not match the pattern '{{pattern}}'.",
      mustMatch: "Route path '{{path}}' must match the pattern '{{pattern}}'.",
    },
    defaultOptions: [{}],
  },
  createOnce(context) {
    let options: Options;
    let mustMatch: RegExp | null;
    let mustNotMatch: RegExp | null;
    let disallowedWords: { word: string; words: string[] }[];

    function check(node: ESTree.Node, path: string) {
      const segments = disallowedWords.length ? segmentWords(path) : [];
      for (const { word, words } of disallowedWords) {
        if (segments.some((segment) => containsSequence(segment, words))) {
          context.report({ node, messageId: 'disallowedWord', data: { path, word } });
          return;
        }
      }

      if (mustNotMatch?.test(path)) {
        context.report({
          node,
          messageId: 'mustNotMatch',
          data: { path, pattern: options.mustNotMatch },
        });
        return;
      }

      if (mustMatch && !mustMatch.test(path)) {
        context.report({
          node,
          messageId: 'mustMatch',
          data: { path, pattern: options.mustMatch },
        });
      }
    }

    return {
      before() {
        options = (context.options[0] ?? {}) as Options;
        mustMatch = options.mustMatch === undefined ? null : new RegExp(options.mustMatch, 'u');
        mustNotMatch =
          options.mustNotMatch === undefined ? null : new RegExp(options.mustNotMatch, 'u');
        disallowedWords = (options.disallowedWords ?? [])
          .map((word) => ({ word, words: toWords(word) }))
          .filter((entry) => entry.words.length > 0);
        return !!(mustMatch || mustNotMatch || disallowedWords.length);
      },
      CallExpression: pathVisitor(context, check),
    };
  },
};
