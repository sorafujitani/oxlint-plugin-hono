import type { CreateOnceRule } from '@oxlint/plugins';
import { createHandlerResolver, type FunctionNode } from '../../handlers';

type Options = {
  max?: number;
};

const DEFAULT_MAX = 5;

export const maxReturn: CreateOnceRule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Enforce a maximum number of return statements in a single route handler',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: {
            type: 'integer',
            minimum: 1,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      tooManyReturns:
        'Route handler has too many return statements ({{count}}). Maximum allowed is {{max}}.',
    },
    defaultOptions: [{ max: DEFAULT_MAX }],
  },

  createOnce(context) {
    let max: number;
    const { getHandlers } = createHandlerResolver(context);

    const returnCounts = new Map<FunctionNode, number>();
    const functionStack: FunctionNode[] = [];
    const handlers = new Set<FunctionNode>();

    function enterFunction(node: FunctionNode) {
      functionStack.push(node);
      returnCounts.set(node, 0);
    }

    function exitFunction() {
      functionStack.pop();
    }

    function reset() {
      returnCounts.clear();
      functionStack.length = 0;
      handlers.clear();
    }

    return {
      before() {
        const options = context.options[0] as Options | undefined;
        reset();
        max = options?.max ?? DEFAULT_MAX;
      },
      after: reset,
      ArrowFunctionExpression: enterFunction,
      FunctionExpression: enterFunction,
      FunctionDeclaration: enterFunction,
      'ArrowFunctionExpression:exit': exitFunction,
      'FunctionExpression:exit': exitFunction,
      'FunctionDeclaration:exit': exitFunction,
      ReturnStatement() {
        const owner = functionStack[functionStack.length - 1];
        if (owner) returnCounts.set(owner, (returnCounts.get(owner) ?? 0) + 1);
      },
      CallExpression(node) {
        for (const handler of getHandlers(node)) handlers.add(handler);
      },
      'Program:exit'() {
        for (const handler of handlers) {
          const count = returnCounts.get(handler) ?? 0;
          if (count <= max || !handler.body) continue;
          context.report({
            node: handler,
            loc: { start: handler.loc.start, end: handler.body.loc.start },
            messageId: 'tooManyReturns',
            data: { count, max },
          });
        }
      },
    };
  },
};
