import type { Plugin } from '@oxlint/plugins';
import { name } from '../package.json';
import { allRules, recommendedRules } from './registry';
import { rules } from './rules.generated';

export default { meta: { name }, rules } satisfies Plugin;

function preset<R extends Record<string, 'warn' | 'error'>>(levels: R) {
  const entries = Object.entries(levels).map(([id, level]) => [`hono/${id}`, level]);
  return {
    jsPlugins: [{ name: 'hono', specifier: name }],
    rules: Object.fromEntries(entries) as {
      [K in keyof R as `hono/${K & string}`]: R[K];
    },
  };
}

export const recommended = preset(recommendedRules);
export const all = preset(allRules);
