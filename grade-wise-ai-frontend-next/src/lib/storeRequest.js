import { getErrorMessage } from "../utils/getErrorMessage.js";

/**
 * Builds the request helper for a store with `loading` and `error` fields. It
 * marks the store as loading, runs `work`, and on failure records the message
 * and rethrows. `work` returns the state to store and may add a `result`.
 */
export function createStoreRequest(set) {
  return async function request(fallbackMessage, work, { silent = false, reset = {}, onError } = {}) {
    set({ ...(silent ? {} : { loading: true, error: null }), ...reset });
    try {
      const { result, ...state } = (await work()) ?? {};
      set({ ...state, loading: false });
      return result;
    } catch (error) {
      const message = getErrorMessage(error, fallbackMessage);
      set({ error: message, loading: false });
      onError?.(message);
      throw error;
    }
  };
}
