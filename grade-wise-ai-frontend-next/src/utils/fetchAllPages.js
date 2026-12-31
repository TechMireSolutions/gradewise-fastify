/**
 * Loads every page of a list. `fetchPage(page)` resolves to `{ items, total }`.
 * Stops at an empty page too, in case the list shrinks while it is being read.
 */
export async function fetchAllPages(fetchPage) {
  const all = [];
  for (let page = 1; ; page += 1) {
    const { items, total } = await fetchPage(page);
    all.push(...items);
    if (items.length === 0 || all.length >= total) return all;
  }
}
