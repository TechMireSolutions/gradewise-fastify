import { useCallback, useEffect, useRef, useState } from "react";
import { deleteDraftApi, fetchDraftApi, saveDraftApi } from "@/features/assessments/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { fromDraftContent, isWorthKeeping, toDraftContent } from "../utils/assessmentFormData.js";

const SAVE_DELAY_MS = 1200;
const RETRY_DELAY_MS = 10_000;
/** Drafts used to be kept in the browser tab, where the next person to sign in could see them. */
const OLD_STORAGE_KEY = "gradewise_create_assessment_draft_v1";

const toText = (values) => (isWorthKeeping(values) ? JSON.stringify(toDraftContent(values)) : "");
/** `unanswered` holds drafts that were sent without an answer. The server may have stored any of them. */
const newSession = () => ({ revision: null, savedText: "", unanswered: new Set(), hasConflict: false, isClosed: false });

/**
 * Keeps the unfinished new assessment in the instructor's account. It is loaded
 * once, then saved a moment after each change, one save after another.
 * `status`: "loading", "load_failed", "idle", "saving", "saved", "failed" or "conflict".
 */
export default function useAssessmentDraft({ values, onRestore }) {
  const sessionRef = useRef(newSession());
  const queueRef = useRef(Promise.resolve());
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [canRetry, setCanRetry] = useState(true);
  const [restoredFrom, setRestoredFrom] = useState(null);
  /** The newer draft from another tab or computer, while the instructor has not chosen. */
  const [otherDraft, setOtherDraft] = useState(null);

  const text = toText(values);
  const latestRef = useRef({ text, onRestore });
  useEffect(() => {
    latestRef.current = { text, onRestore };
  });

  const session = sessionRef.current;
  const hasChanges = !session.isClosed && text !== session.savedText;

  const askWhichToKeep = useCallback((draft) => {
    sessionRef.current.hasConflict = true;
    setOtherDraft(draft);
    setStatus("conflict");
  }, []);

  const take = useCallback((draft) => {
    const restored = fromDraftContent(draft.content);
    sessionRef.current = { ...newSession(), revision: draft.revision, savedText: toText(restored) };
    latestRef.current.onRestore(restored);
    setOtherDraft(null);
    setRestoredFrom(draft.updatedAt);
    setStatus("saved");
  }, []);

  const fail = useCallback((err) => {
    const code = err.response?.status;
    // Sending the same draft again cannot help when the server refused what is in it.
    setCanRetry(!code || code === 408 || code === 429 || code >= 500);
    setMessage(getErrorMessage(err));
    setStatus("failed");
  }, []);

  const load = useCallback(async () => {
    const current = sessionRef.current;
    const isWanted = () => current === sessionRef.current && !current.isClosed;
    try {
      const { data } = await fetchDraftApi();
      if (!isWanted()) return;
      const draft = data.data?.content ? data.data : null;
      if (!draft) setStatus("idle");
      // Typing began before the draft arrived.
      else if (latestRef.current.text) askWhichToKeep(draft);
      else take(draft);
    } catch (err) {
      if (!isWanted()) return;
      setMessage(getErrorMessage(err));
      setStatus("load_failed");
    }
  }, [askWhichToKeep, take]);

  useEffect(() => {
    try {
      window.sessionStorage.removeItem(OLD_STORAGE_KEY);
    } catch {
      // Without storage there is nothing to remove.
    }
    load();
  }, [load]);

  const save = useCallback(async (content) => {
    const current = sessionRef.current;
    if (current.isClosed || current.hasConflict || content === current.savedText) return;
    setStatus("saving");
    try {
      if (content) {
        current.unanswered.add(content);
        const { data } = await saveDraftApi({ content: JSON.parse(content), revision: current.revision });
        current.revision = data.data.revision;
      } else {
        if (current.revision !== null) await deleteDraftApi();
        current.revision = null;
      }
      current.savedText = content;
      current.unanswered.clear();
      setStatus(content ? "saved" : "idle");
    } catch (err) {
      if (err.response?.status !== 409) return fail(err);
      try {
        const { data } = await fetchDraftApi();
        const stored = data.data?.content ? data.data : null;
        const storedText = stored && toText(fromDraftContent(stored.content));
        if (stored && !current.unanswered.has(storedText)) return askWhichToKeep(stored);
        // It is this page's own draft, stored by a try that got no answer, or it is gone.
        Object.assign(current, { revision: stored?.revision ?? null, savedText: storedText ?? "" });
        current.unanswered.clear();
        setStatus("saved");
        return save(content);
      } catch (loadError) {
        fail(loadError);
      }
    }
  }, [askWhichToKeep, fail]);

  const saveNow = useCallback(() => {
    queueRef.current = queueRef.current.then(() => save(latestRef.current.text));
    return queueRef.current;
  }, [save]);

  const isLoading = status === "loading";
  useEffect(() => {
    if (isLoading || !hasChanges) return;
    const timer = setTimeout(saveNow, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, hasChanges, isLoading, saveNow]);

  const isWaitingToRetry = status === "failed" && canRetry && hasChanges;
  useEffect(() => {
    if (!isWaitingToRetry) return;
    const timer = setInterval(saveNow, RETRY_DELAY_MS);
    window.addEventListener("online", saveNow);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", saveNow);
    };
  }, [isWaitingToRetry, saveNow]);

  // Leaving the page saves the last change. Closing the tab asks first.
  const isLoadingRef = useRef(true);
  useEffect(() => {
    isLoadingRef.current = isLoading;
  }, [isLoading]);
  useEffect(() => () => {
    if (!isLoadingRef.current) saveNow();
  }, [saveNow]);
  useEffect(() => {
    if (!hasChanges) return;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChanges]);

  return {
    status: hasChanges && status === "saved" ? "saving" : status,
    message,
    isRetrying: isWaitingToRetry,
    reload: () => {
      setStatus("loading");
      return load();
    },
    restoredFrom,
    otherDraft,
    takeOther: () => take(otherDraft),
    keepMine: () => {
      Object.assign(sessionRef.current, { revision: otherDraft.revision, hasConflict: false });
      setOtherDraft(null);
      return saveNow();
    },
    /** The assessment was created, so its draft is no longer needed. */
    finish: async () => {
      const current = sessionRef.current;
      current.isClosed = true;
      await queueRef.current;
      // A draft from another computer was never looked at here. It stays.
      if (current.hasConflict || current.revision === null) return;
      try {
        await deleteDraftApi();
      } catch (err) {
        console.warn("[CreateAssessment] The draft could not be deleted:", getErrorMessage(err));
      }
    },
    /** Begins another assessment after `finish`. */
    startNew: () => {
      sessionRef.current = newSession();
      setOtherDraft(null);
      setRestoredFrom(null);
      setStatus("idle");
    },
  };
}
