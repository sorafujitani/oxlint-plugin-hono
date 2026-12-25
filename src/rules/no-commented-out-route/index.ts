import type { TSESTree } from '@typescript-eslint/utils';
import { createRule } from '../../utils';

type Options = [];
type MessageIds = 'commentedOutRoute';

const COMMENTED_OUT_ROUTE =
  /^\s*[\w$.?]*\.(?:(?:get|post|put|delete|patch|options|all|route|mount)\s*\(\s*['"`]|on\s*\(\s*['"`[]|use\s*\()/mu;

export const noCommentedOutRoute = createRule<Options, MessageIds>({
  name: 'no-commented-out-route',
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow commented-out Hono routes.',
    },
    schema: [],
    messages: {
      commentedOutRoute: 'Remove this commented-out route instead of leaving it in the code.',
    },
  },
  defaultOptions: [],
  createOnce(context) {
    function check(comment: TSESTree.Comment) {
      if (!COMMENTED_OUT_ROUTE.test(comment.value)) {
        return;
      }
      context.report({ node: comment, messageId: 'commentedOutRoute' });
    }

    return {
      Program() {
        context.sourceCode.getAllComments().forEach(check);
      },
    };
  },
});
