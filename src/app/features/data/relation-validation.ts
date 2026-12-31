/** Check display expressions without executing them or calculating any results. */
export function formulaError(target: string, value: string, events: string[]): string {
  const tokens = value.match(/\[[^\]]+\]|(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?|\S/g) ?? [];
  let depth = 0;
  let needsValue = true;
  let hasEvent = false;
  for (const token of tokens) {
    if (needsValue) {
      if (token === '(') { depth++; continue; }
      if (token === '-') continue;
      if (token.startsWith('[')) {
        const id = token.slice(1, -1);
        if (!events.includes(id)) return 'Select an existing basic event.';
        if (target === id) return 'An event cannot reference itself.';
        hasEvent = true;
      } else if (!Number.isFinite(Number(token))) return 'Enter a number or an event.';
      needsValue = false;
    } else if (token === ')' && depth > 0) depth--;
    else if (['+', '-', '*', '/'].includes(token)) needsValue = true;
    else return 'Check the operators and parentheses.';
  }
  if (depth || needsValue) return 'Complete the formula and close any open parentheses.';
  return hasEvent ? '' : 'Include at least one basic event.';
}
