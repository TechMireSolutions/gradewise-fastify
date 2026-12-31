"use client";

import { useCallback, useEffect, useRef } from "react";

/** How long to wait after the last key press before searching. */
export const SEARCH_DELAY_MS = 300;

/** `run(...args)` calls `callback` once no other call follows within `delay`. `cancel()` drops a waiting call. */
export default function useDebouncedCallback(callback, delay = SEARCH_DELAY_MS) {
  const timer = useRef(null);
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  }, [callback]);

  const cancel = useCallback(() => clearTimeout(timer.current), []);
  const run = useCallback(
    (...args) => {
      cancel();
      timer.current = setTimeout(() => latest.current(...args), delay);
    },
    [cancel, delay]
  );
  useEffect(() => cancel, [cancel]);

  return { run, cancel };
}
