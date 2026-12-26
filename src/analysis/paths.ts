export const PARAM_SEGMENT = /^:([^{}?]+)(\{.+\})?(\?)?$/;

function characterClassEnd(path: string, start: number): number {
  for (let i = start; i < path.length; i++) {
    if (path[i] === '\\') i++;
    else if (path[i] === ']') return i;
  }
  return -1;
}

export function splitRoutingPath(path: string): string[] {
  if (!path.includes('{')) return path.split('/');
  const segments: string[] = [];
  let start = 0;
  let depth = 0;
  let canCloseClass = true;

  for (let i = 0; i < path.length; i++) {
    const char = path[i];
    if (char === '/' && depth === 0) {
      segments.push(path.slice(start, i));
      start = i + 1;
    } else if (char === '{' && path[start] === ':') {
      depth++;
    } else if (depth > 0) {
      // Escaped braces and braces in a character class do not delimit the pattern.
      if (char === '}') depth--;
      else if (char === '\\') i++;
      else if (char === '[' && canCloseClass) {
        const end = characterClassEnd(path, i + 1);
        // Don't rescan the remaining path for each unmatched '['.
        if (end === -1) canCloseClass = false;
        else i = end;
      }
    }
  }
  segments.push(path.slice(start));
  return segments;
}

export function pathParameters(path: string): string[] {
  if (!path.includes(':')) return [];
  const params: string[] = [];
  for (const segment of splitRoutingPath(path)) {
    const match = PARAM_SEGMENT.exec(segment);
    if (match) params.push(match[1]);
  }
  return params;
}

export function staticSegments(path: string): string[] {
  return splitRoutingPath(path).filter((segment) => !segment.startsWith(':'));
}

// Hono 5 no longer exports its optional parameter helper.
export function expandOptionalParameter(path: string): string[] {
  if (!path.endsWith('?') || !path.includes(':')) return [path];

  const results = new Set<string>();
  let basePath = '';
  // Hono expands optional parameters on raw slash boundaries, even inside patterns.
  for (const segment of path.split('/')) {
    if (!segment) continue;
    if (segment.endsWith('?') && segment.includes(':')) {
      results.add(basePath || '/');
      basePath += '/' + segment.slice(0, -1);
      results.add(basePath);
    } else {
      basePath += '/' + segment;
    }
  }
  return [...results];
}
