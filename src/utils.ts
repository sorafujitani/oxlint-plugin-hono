import { eslintCompatPlugin, type Plugin } from '@oxlint/plugins';
import type { TSESLint, TSESTree } from '@typescript-eslint/utils';

type Visitor = {
  [K in keyof TSESLint.RuleListener as string extends K ? never : K]: TSESLint.RuleListener[K];
} & {
  ':function'?(node: TSESTree.Node): void;
  ':function:exit'?(node: TSESTree.Node): void;
  onCodePathStart?(path: TSESLint.CodePath, node: TSESTree.Node): void;
  onCodePathEnd?(): void;
  onCodePathSegmentStart?(segment: TSESLint.CodePathSegment): void;
  onCodePathSegmentEnd?(segment: TSESLint.CodePathSegment): void;
  before?(): void | boolean;
  after?(): void;
};

export function createRule<Options extends unknown[], Id extends string>(rule: {
  name: string;
  meta: TSESLint.RuleMetaDataWithDocs<Id, unknown, Options>;
  defaultOptions: Options;
  createOnce(context: Readonly<TSESLint.RuleContext<Id, Options>>): Visitor;
}): TSESLint.RuleModule<Id, Options> & { name: string } {
  rule.meta.docs.url = `https://github.com/ouka-lab/eslint-plugin-hono/blob/master/docs/rules/${rule.name}.md`;
  const compatible = {
    ...rule,
    create(context: Readonly<TSESLint.RuleContext<Id, Options>>) {
      // Each ESLint alias needs an independent context.
      const adapter = { ...rule };
      // SAFETY: the adapter wraps createOnce using the common visitor API.
      eslintCompatPlugin({ rules: { [rule.name]: adapter } } as unknown as Plugin);
      // SAFETY: eslintCompatPlugin added create to this copy in place.
      return (adapter as unknown as TSESLint.RuleModule<Id, Options>).create(context);
    },
  };
  return compatible;
}

export function findVariable(
  scope: TSESLint.Scope.Scope,
  name: string,
): TSESLint.Scope.Variable | null {
  for (let current: TSESLint.Scope.Scope | null = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (variable) return variable;
  }
  return null;
}
