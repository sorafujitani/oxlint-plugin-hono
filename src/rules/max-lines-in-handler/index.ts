import type { CreateOnceRule, ESTree } from '@oxlint/plugins';
import { createHandlerResolver, type FunctionNode } from '../../analysis/handlers';
import { maxProperty } from '../../options';

const defaults = { max: 40, skipBlankLines: false, skipComments: false };

export const maxLinesInHandler: CreateOnceRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce a maximum number of lines in a single route handler',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: maxProperty,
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
    defaultOptions: [defaults],
  },

  createOnce(context) {
    let options: typeof defaults;
    const { getHandlers } = createHandlerResolver(context);

    const handlers = new Set<FunctionNode>();

    function getCommentOnlyLines(): Set<number> {
      const remaining = new Map<number, string[]>();
      for (const comment of context.sourceCode.getAllComments()) {
        const { start, end } = comment.loc;
        for (let line = start.line; line <= end.line; line++) {
          // Oxlint columns use UTF-16 code units, not Unicode code points.
          const chars = remaining.get(line) ?? context.sourceCode.lines[line - 1].split('');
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

    function countLines(handler: ESTree.Node, commentLines: Set<number>): number {
      const { start, end } = handler.loc;
      const { skipBlankLines, skipComments } = options;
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
        options = context.options[0] as typeof defaults;
      },
      after: reset,
      CallExpression(node) {
        for (const handler of getHandlers(node)) handlers.add(handler);
      },
      'Program:exit'() {
        const { skipComments, max } = options;
        const commentLines = skipComments ? getCommentOnlyLines() : new Set<number>();
        for (const handler of handlers) {
          const count = countLines(handler, commentLines);
          if (count <= max || !handler.body) continue;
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
};
