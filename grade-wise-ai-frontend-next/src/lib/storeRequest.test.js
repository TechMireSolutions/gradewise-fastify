import test from "node:test";
import assert from "node:assert/strict";
import { createSectionLoader, createStoreRequest, idleSections } from "./storeRequest.js";

function setup() {
  let state = { loading: false, error: null, items: [] };
  const history = [];
  const set = (patch) => {
    state = { ...state, ...patch };
    history.push(state);
  };
  return { request: createStoreRequest(set), history, getState: () => state };
}

test("stores the new state and returns the result", async () => {
  const { request, history, getState } = setup();
  const result = await request("Failed", async () => ({ items: [1], result: "done" }));
  assert.equal(result, "done");
  assert.equal(history[0].loading, true);
  assert.deepEqual(getState(), { loading: false, error: null, items: [1] });
});

test("a silent request does not show loading", async () => {
  const { request, history } = setup();
  await request("Failed", async () => ({ items: [1] }), { silent: true });
  assert.ok(history.every((state) => state.loading === false));
});

test("records the message, reports it and rethrows the original error", async () => {
  const { request, getState } = setup();
  const failure = { response: { data: { message: "Not allowed" } } };
  let reported;
  await assert.rejects(
    request("Failed", async () => { throw failure; }, { onError: (message) => { reported = message; } }),
    (error) => error === failure
  );
  assert.equal(reported, "Not allowed");
  assert.equal(getState().error, "Not allowed");
  assert.equal(getState().loading, false);
});

test("an answer that is no longer wanted changes nothing", async () => {
  const { request, getState } = setup();
  const result = await request("Failed", async () => ({ items: [1], result: "late" }), { isCurrent: () => false });
  assert.equal(result, undefined);
  assert.deepEqual(getState().items, []);
  await request("Failed", async () => { throw new Error("late"); }, { isCurrent: () => false });
  assert.equal(getState().error, null);
});

function setupSections() {
  let state = { sections: idleSections(["list", "details"]), items: [] };
  const set = (patch) => {
    state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  };
  return { ...createSectionLoader(set), getState: () => state };
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test("a late answer does not replace a newer one", async () => {
  const { load, getState } = setupSections();
  const slow = deferred();
  const first = load("list", "Failed", () => slow.promise);
  assert.equal(await load("list", "Failed", async () => ({ items: ["new"] })), true);
  slow.resolve({ items: ["old"] });
  assert.equal(await first, false);
  assert.deepEqual(getState().items, ["new"]);
});

test("a late failure is not reported", async () => {
  const { load, getState } = setupSections();
  const slow = deferred();
  const first = load("list", "Failed", () => slow.promise);
  await load("list", "Failed", async () => ({ items: ["new"] }));
  slow.reject(new Error("timeout"));
  assert.equal(await first, false);
  assert.equal(getState().sections.list.error, null);
});

test("each section keeps its own loading and error", async () => {
  const { load, getState } = setupSections();
  const slow = deferred();
  const details = load("details", "Failed", () => slow.promise);
  await load("list", "The list failed.", async () => { throw {}; });
  assert.deepEqual(getState().sections.list, { loading: false, error: "The list failed." });
  assert.deepEqual(getState().sections.details, { loading: true, error: null });
  slow.resolve({});
  await details;
  assert.equal(getState().sections.details.loading, false);
});

test("a cancelled section ignores its running request", async () => {
  const { load, cancel, getState } = setupSections();
  const slow = deferred();
  const running = load("list", "Failed", () => slow.promise);
  cancel("list");
  assert.equal(getState().sections.list.loading, false);
  slow.resolve({ items: ["old"] });
  assert.equal(await running, false);
  assert.deepEqual(getState().items, []);
});
