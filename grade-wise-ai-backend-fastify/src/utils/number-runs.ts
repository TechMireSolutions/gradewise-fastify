/** Numbers in rising order as short text: 1, 2, 3, 5 becomes "1–3, 5". `name` writes one number. */
export function formatRuns(numbers: readonly number[], name: (number: number) => string = String): string {
  const runs: Array<[number, number]> = [];
  for (const number of numbers) {
    const last = runs.at(-1);
    if (last && number === last[1] + 1) last[1] = number;
    else runs.push([number, number]);
  }
  return runs.map(([from, to]) => (from === to ? name(from) : `${name(from)}–${name(to)}`)).join(", ");
}
