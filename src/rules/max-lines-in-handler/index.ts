import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../../utils';
import { createHandlerResolver, type FunctionNode } from '../../handlers';

type Options = [
  {
    max?: number;
    skipBlankLines?: boolean;
    skipComments?: boolean;
  },
];
type MessageIds = 'tooManyLines';

const DEFAULT_MAX = 40;

export const maxLinesInHandler = createRule<Options, MessageIds>({
  name: 'max-lines-in-handler',
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce a maximum number of lines in a single route handler',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: {
            type: 'integer',
            minimum: 1,
          },
          skipBlankLines: {
            type: 'boolean',
          },
          skipComments: {
            type: 'boolean',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      tooManyLines: 'Route handler has too many lines ({{count}}). Maximum allowed is {{max}}.',
    },
  },
  defaultOptions: [{ max: DEFAULT_MAX }],
  createOnce(context) {
    let max: number;
    let skipBlankLines: boolean;
    let skipComments: boolean;
    const { getHandlers } = createHandlerResolver(context);

    const handlers = new Set<FunctionNode>();

    function getCommentOnlyLines(): Set<number> {
      const remaining = new Map<number, string[]>();
      for (const comment of context.sourceCode.getAllComments()) {
        const { start, end } = comment.loc;
        for (let line = start.line; line <= end.line; line++) {
          const chars = remaining.get(line) ?? [...context.sourceCode.lines[line - 1]];
          const from = line === start.line ? start.column : 0;
          const to = line === end.line ? end.column : chars.length;
          for (let column = from; column < to; column++) chars[column] = ' ';
          remaining.set(line, chars);
        }
      }
      const lines = new Set<number>();
      for (const [line, chars] of remaining) {
        if (chars.join('').trim() === '') lines.add(line);
      }
      return lines;
    }

    function countLines(handler: TSESTree.Node, commentLines: Set<number>): number {
      const { start, end } = handler.loc;
      if (!skipBlankLines && !skipComments) return end.line - start.line + 1;
      let count = 0;
      for (let line = start.line; line <= end.line; line++) {
        if (skipBlankLines && context.sourceCode.lines[line - 1].trim() === '') continue;
        if (skipComments && commentLines.has(line)) continue;
        count++;
      }
      return count;
    }

    function reset() {
      handlers.clear();
    }

    return {
      before() {
        reset();
        max = context.options[0]?.max ?? DEFAULT_MAX;
        skipBlankLines = context.options[0]?.skipBlankLines ?? false;
        skipComments = context.options[0]?.skipComments ?? false;
      },
      after: reset,
      CallExpression(node) {
        for (const handler of getHandlers(node)) handlers.add(handler);
      },
      'Program:exit'() {
        const commentLines = skipComments ? getCommentOnlyLines() : new Set<number>();
        for (const handler of handlers) {
          const count = countLines(handler, commentLines);
          if (count <= max) continue;
          context.report({
            node: handler,
            loc: { start: handler.loc.start, end: handler.body.loc.start },
            messageId: 'tooManyLines',
            data: { count, max },
          });
        }
      },
    };
  },
});
