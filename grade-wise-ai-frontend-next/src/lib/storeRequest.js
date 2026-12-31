import { getErrorMessage } from "../utils/getErrorMessage.js";

/**
 * Builds the request helper for a store with `loading` and `error` fields. It
 * marks the store as loading, runs `work`, and on failure records the message
 * and rethrows. `work` returns the state to store and may add a `result`.
 * When `isCurrent` says the answer is no longer wanted, nothing changes and the
 * request resolves to undefined.
 */
export function createStoreRequest(set) {
  return async function request(fallbackMessage, work, { silent = false, reset = {}, onError, isCurrent = () => true } = {}) {
    set({ ...(silent ? {} : { loading: true, error: null }), ...reset });
    try {
      const { result, ...state } = (await work()) ?? {};
      if (!isCurrent()) return undefined;
      set({ ...state, loading: false });
      return result;
    } catch (error) {
      if (!isCurrent()) return undefined;
      const message = getErrorMessage(error, fallbackMessage);
      set({ error: message, loading: false });
      onError?.(message);
      throw error;
    }
  };
}

const IDLE_SECTION = { loading: false, error: null };

/** The starting `sections` state for `createSectionLoader`. */
export const idleSections = (names) => Object.fromEntries(names.map((name) => [name, IDLE_SECTION]));

/**
 * Builds a loader for a store whose parts load on their own. Each part keeps its
 * `loading` and `error` in `sections[name]`, and only its newest request counts.
 * `load` never throws: it resolves to whether its answer was stored.
 */
export function createSectionLoader(set) {
  const latest = {};
  const start = (name) => (latest[name] = (latest[name] ?? 0) + 1);
  const setSection = (name, status, patch) =>
    set((state) => ({ ...patch, sections: { ...state.sections, [name]: status } }));

  return {
    async load(name, fallbackMessage, work, reset = {}) {
      const run = start(name);
      setSection(name, { loading: true, error: null }, reset);
      try {
        const patch = await work();
        if (latest[name] !== run) return false;
        setSection(name, IDLE_SECTION, patch);
        return true;
      } catch (error) {
        if (latest[name] === run) {
          setSection(name, { loading: false, error: getErrorMessage(error, fallbackMessage) });
        }
        return false;
      }
    },
    /** Forgets a part's running request and its error. */
    cancel(name) {
      start(name);
      setSection(name, IDLE_SECTION);
    },
  };
}
