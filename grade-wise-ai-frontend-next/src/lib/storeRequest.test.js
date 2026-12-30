import test from "node:test";
import assert from "node:assert/strict";
import { createStoreRequest } from "./storeRequest.js";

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
