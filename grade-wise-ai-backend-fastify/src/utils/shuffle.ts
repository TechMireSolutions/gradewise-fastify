/** Returns a shuffled copy (Fisher–Yates). */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** A shuffled copy that is never in the original order, for lists of two or more different items. */
export function shuffledOutOfOrder<T>(
  items: readonly T[],
  random: () => number = Math.random
): T[] {
  const result = shuffled(items, random);
  const isUnchanged = result.every((item, index) => item === items[index]);
  return isUnchanged ? [...result.slice(1), ...result.slice(0, 1)] : result;
}

/** A random source that gives the same numbers every time for the same `seed` text. */
export function seededRandom(seed: string): () => number {
  // FNV-1a turns the text into a number; mulberry32 turns that into a sequence.
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
