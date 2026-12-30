/** Returns a shuffled copy (Fisher–Yates). */
export function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** A shuffled copy that is never in the original order, for lists of two or more different items. */
export function shuffledOutOfOrder<T>(items: readonly T[]): T[] {
  const result = shuffled(items);
  const isUnchanged = result.every((item, index) => item === items[index]);
  return isUnchanged ? [...result.slice(1), ...result.slice(0, 1)] : result;
}
