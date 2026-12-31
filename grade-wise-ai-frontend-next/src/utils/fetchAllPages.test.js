import test from "node:test";
import assert from "node:assert/strict";
import { fetchAllPages } from "./fetchAllPages.js";

const pager = (count, size) => {
  const calls = [];
  const items = Array.from({ length: count }, (_, i) => i);
  return {
    calls,
    fetchPage: async (page) => {
      calls.push(page);
      return { items: items.slice((page - 1) * size, page * size), total: count };
    },
  };
};

test("fetchAllPages reads every page once", async () => {
  const { fetchPage, calls } = pager(450, 200);
  assert.equal((await fetchAllPages(fetchPage)).length, 450);
  assert.deepEqual(calls, [1, 2, 3]);
});

test("fetchAllPages handles an empty list and a list that shrinks", async () => {
  assert.deepEqual(await fetchAllPages(pager(0, 200).fetchPage), []);
  const shrinking = async (page) => ({ items: page === 1 ? ["a"] : [], total: 5 });
  assert.deepEqual(await fetchAllPages(shrinking), ["a"]);
});
