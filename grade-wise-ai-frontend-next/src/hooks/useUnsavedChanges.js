"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Asks before unsaved edits are lost. Covers links on the page, the browser's Back button,
 * closing or reloading the tab, and any action wrapped in `guard`.
 * Show the question with `UnsavedChangesModal`.
 */
export default function useUnsavedChanges(isDirty) {
  const router = useRouter();
  /** What to do for each answer: `{ leave, stay }`, or null when nothing is being asked. */
  const [pending, setPending] = useState(null);
  // Back cannot be cancelled. Instead a second entry for this page is added to the
  // history, so the first Back stays here and leaves time to ask.
  const hasExtraEntry = useRef(false);
  const isLeaving = useRef(false);

  useEffect(() => {
    const addExtraEntry = () => {
      // Copying the state keeps the entry valid for the Next.js router.
      window.history.pushState(window.history.state, "", window.location.href);
      hasExtraEntry.current = true;
    };

    const { pathname } = window.location;
    const handlePopState = () => {
      if (!hasExtraEntry.current || window.location.pathname !== pathname) return;
      hasExtraEntry.current = false;
      const goBack = () => window.history.back();
      if (isDirty) setPending({ leave: goBack, stay: addExtraEntry });
      else goBack();
    };
    window.addEventListener("popstate", handlePopState);

    // With no earlier page there is nothing to go back to.
    if (isDirty && !hasExtraEntry.current && window.history.length > 1) addExtraEntry();

    return () => window.removeEventListener("popstate", handlePopState);
  }, [isDirty]);

  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (event) => {
      if (!isLeaving.current) event.preventDefault();
    };

    const handleLinkClick = (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.hasAttribute("download") || link.target === "_blank" || link.origin !== window.location.origin) return;
      if (link.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      const destination = link.pathname + link.search + link.hash;
      // Replacing the extra entry keeps this page in the history only once.
      setPending({
        leave: () => (hasExtraEntry.current ? router.replace(destination) : router.push(destination)),
      });
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleLinkClick, true);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleLinkClick, true);
    };
  }, [isDirty, router]);

  const guard = useCallback((action) => (isDirty ? setPending({ leave: action }) : action()), [isDirty]);

  return {
    guard,
    isAsking: pending !== null,
    stay: () => {
      setPending(null);
      pending?.stay?.();
    },
    leave: () => {
      isLeaving.current = true;
      setPending(null);
      pending?.leave();
    },
  };
}
