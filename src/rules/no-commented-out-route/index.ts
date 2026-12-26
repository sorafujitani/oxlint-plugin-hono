import type { CreateOnceRule, ESTree } from '@oxlint/plugins';

// A get() or delete() call with a single key can refer to a Map or Headers.
const COMMENTED_OUT_GET_OR_DELETE =
  /^\s*[\w$.?]*\.(?:get|delete)\s*\(\s*['"`](?:[/*]|\$\{|[^'"`\n]*['"`]\s*,)/mu;
const COMMENTED_OUT_ROUTE =
  /^\s*[\w$.?]*\.(?:(?:post|put|patch|options|all|route|mount)\s*\(\s*['"`]|on\s*\(\s*['"`[]|use\s*\()/mu;

export const noCommentedOutRoute: CreateOnceRule = {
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

  createOnce(context) {
    function check(comment: ESTree.Comment) {
      if (
        comment.type === 'Block' &&
        comment.value.startsWith('*') &&
        /@example\b/u.test(comment.value)
      )
        return;
      if (
        !COMMENTED_OUT_ROUTE.test(comment.value) &&
        !COMMENTED_OUT_GET_OR_DELETE.test(comment.value)
      ) {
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
};
