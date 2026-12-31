import { useCallback, useEffect, useRef, useState } from "react";
import { DRAFT_STORAGE_KEY } from "../utils/assessmentBuilderUtils.js";

function isMeaningfulDraft({ formState: data, questionBlocks: blocks, linkEntries: links }) {
  if (String(data?.title || "").trim().length > 0) return true;
  if (String(data?.prompt || "").trim().length > 0) return true;
  if (Number(data?.maxAttempts) > 1) return true;
  if (links.some((entry) => entry.url.trim().length > 0)) return true;
  if (blocks.length > 1) return true;
  if (blocks.some((block) => block.instructions?.trim() || block.difficulty || block.pageFrom || block.pageTo)) return true;
  return false;
}

function readDraftFromStorage() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

function clearDraftFromStorage() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors (private mode, quota, etc.)
  }
}

/**
 * Keeps an unfinished assessment in sessionStorage and restores it once on load.
 * `parseDraft` turns the stored JSON into form values; `onRestore` puts them in the form.
 */
export default function useAssessmentDraft({ enabled, values, parseDraft, onRestore }) {
  const [draftRestored, setDraftRestored] = useState(false);
  const hydratedRef = useRef(false);
  const saveTimerRef = useRef(null);
  const { formState, linkEntries, questionBlocks, activePreset } = values;

  // After mount, so the server and the browser render the same first page.
  useEffect(() => {
    if (!enabled || hydratedRef.current) return;
    hydratedRef.current = true;
    const saved = readDraftFromStorage();
    if (!saved) return;

    const draft = parseDraft(saved);
    if (isMeaningfulDraft(draft)) {
      onRestore(draft);
      setDraftRestored(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !hydratedRef.current) return;
    saveTimerRef.current = setTimeout(() => {
      const draft = { formState, linkEntries, questionBlocks, activePreset };
      if (!isMeaningfulDraft(draft)) {
        clearDraftFromStorage();
        return;
      }
      try {
        window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      } catch {
        // Ignore storage errors
      }
    }, 350);

    return () => clearTimeout(saveTimerRef.current);
  }, [enabled, formState, questionBlocks, linkEntries, activePreset]);

  const clearDraft = useCallback(() => {
    // A save still waiting would bring the draft back.
    clearTimeout(saveTimerRef.current);
    clearDraftFromStorage();
    setDraftRestored(false);
  }, []);

  return { draftRestored, clearDraft };
}
