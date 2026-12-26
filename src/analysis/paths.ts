export const PARAM_SEGMENT = /^:([^{}]+)(\{.+\})?$/;

export function splitRoutingPath(path: string): string[] {
  if (!path.includes('{')) return path.split('/');
  const segments: string[] = [];
  let current = '';
  let depth = 0;

  for (const char of path) {
    if (char === '{') depth++;
    else if (char === '}' && depth > 0) depth--;

    if (char === '/' && depth === 0) {
      segments.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  segments.push(current);

  return segments;
}

export function pathParameters(path: string): string[] {
  const params: string[] = [];
  for (const segment of splitRoutingPath(path)) {
    const match = PARAM_SEGMENT.exec(segment);
    if (match) params.push(match[1].replace(/\?$/, ''));
  }
  return params;
}

export function staticSegments(path: string): string[] {
  return splitRoutingPath(path).filter((segment) => !segment.startsWith(':'));
}

// Hono 5 no longer exports its optional parameter helper.
export function expandOptionalParameter(path: string): string[] {
  if (!path.endsWith('?') || !path.includes(':')) return [path];

  const results: string[] = [];
  let basePath = '';
  for (const segment of path.split('/')) {
    if (segment !== '' && !segment.includes(':')) {
      basePath += '/' + segment;
    } else if (segment.includes(':')) {
      if (segment.endsWith('?')) {
        results.push(results.length === 0 && basePath === '' ? '/' : basePath);
        basePath += '/' + segment.slice(0, -1);
        results.push(basePath);
      } else {
        basePath += '/' + segment;
      }
    }
  }
  return [...new Set(results)];
}
