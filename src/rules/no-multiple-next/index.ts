import type { CreateOnceRule, ESTree, VisitorWithHooks } from '@oxlint/plugins';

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
    type Segment = { id: string; prevSegments: { id: string }[] };
    type Frame = {
      nextParamName: string | null;
      currentSegments: Set<string>;
      called: Set<string>;
    };
    let funcInfo: Frame | null = null;
    const funcStack: Frame[] = [];

    function reset() {
      funcInfo = null;
      funcStack.length = 0;
    }

    // Oxlint supports code-path callbacks but omits their signatures from VisitorWithHooks.
    const visitor: VisitorWithHooks = {
      before: reset,
      after: reset,
      CallExpression: checkCall,
    };
    return Object.assign(visitor, {
      onCodePathStart(_codePath: unknown, node: ESTree.Node) {
        let nextParamName: string | null = null;

        if (
          node.type === 'ArrowFunctionExpression' ||
          node.type === 'FunctionExpression' ||
          node.type === 'FunctionDeclaration'
        ) {
          if (node.params.length >= 2) {
            const secondParam = node.params[1];
            if (secondParam.type === 'Identifier') {
              nextParamName = secondParam.name;
            }
          }
        }

        funcInfo = {
          nextParamName,
          currentSegments: new Set(),
          called: new Set(),
        };
        funcStack.push(funcInfo);
      },

      onCodePathEnd() {
        funcStack.pop();
        funcInfo = funcStack.length > 0 ? funcStack[funcStack.length - 1] : null;
      },

      onCodePathSegmentStart(segment: Segment) {
        if (!funcInfo) return;
        funcInfo.currentSegments.add(segment.id);

        for (const prev of segment.prevSegments) {
          if (funcInfo.called.has(prev.id)) {
            funcInfo.called.add(segment.id);
            return;
          }
        }
        funcInfo.called.delete(segment.id);
      },

      onCodePathSegmentEnd(segment: Segment) {
        if (!funcInfo) return;
        funcInfo.currentSegments.delete(segment.id);
      },
    });

    function checkCall(node: ESTree.CallExpression) {
      if (!funcInfo || !funcInfo.nextParamName) return;

      const callee = node.callee;
      if (callee.type === 'Identifier' && callee.name === funcInfo.nextParamName) {
        let current: ESTree.Node | null = node.parent;
        while (current) {
          if (
            current.type === 'WhileStatement' ||
            current.type === 'DoWhileStatement' ||
            current.type === 'ForStatement' ||
            current.type === 'ForInStatement' ||
            current.type === 'ForOfStatement'
          ) {
            context.report({
              node,
              messageId: 'multipleNext',
            });
            return;
          }
          if (
            current.type === 'FunctionExpression' ||
            current.type === 'ArrowFunctionExpression' ||
            current.type === 'FunctionDeclaration'
          ) {
            break;
          }
          current = current.parent;
        }

        for (const segmentId of funcInfo.currentSegments) {
          if (funcInfo.called.has(segmentId)) {
            context.report({ node, messageId: 'multipleNext' });
          } else {
            funcInfo.called.add(segmentId);
          }
        }
      }
    }
  },
};
