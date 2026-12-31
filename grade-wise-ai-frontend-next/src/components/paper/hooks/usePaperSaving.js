import { useEffect, useRef, useState } from "react";
import { createPaperApi, markPaperDownloadedApi, updatePaperApi } from "@/features/assessments/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const SAVE_DELAY_MS = 1200;

/** A paper that is not on the server yet. */
const newSession = () => ({ id: null, revision: null, downloadedAt: null, savedText: "", isOpening: false, hasConflict: false });

/**
 * Keeps the paper on the server. `body` is what to save, or null while there are
 * no questions. Saves run one after another, a moment after each change.
 */
export default function usePaperSaving({ assessmentId, body }) {
  const sessionRef = useRef(newSession());
  const queueRef = useRef(Promise.resolve(true));
  const [, refresh] = useState(0);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  const text = body ? JSON.stringify(body) : "";
  const session = sessionRef.current;
  const isLocked = Boolean(session.downloadedAt);
  const hasChanges = Boolean(text) && !session.isOpening && !isLocked && text !== session.savedText;

  const save = async (target, content) => {
    if (!content || target.isOpening || target.downloadedAt || content === target.savedText) return true;
    if (target.hasConflict) return false;
    const isCurrent = () => target === sessionRef.current;
    if (isCurrent()) setStatus("saving");
    try {
      const paper = JSON.parse(content);
      const { data } = target.id
        ? await updatePaperApi(assessmentId, target.id, { ...paper, revision: target.revision })
        : await createPaperApi(assessmentId, paper);
      Object.assign(target, data.data, { savedText: content });
      if (isCurrent()) setStatus("saved");
      return true;
    } catch (err) {
      target.hasConflict = err.response?.status === 409;
      if (isCurrent()) {
        setStatus(target.hasConflict ? "conflict" : "failed");
        setMessage(getErrorMessage(err));
      }
      return false;
    }
  };

  /** Saves what is on screen now. Resolves to false when it could not. */
  const saveNow = () => {
    const target = sessionRef.current;
    queueRef.current = queueRef.current.then(() => save(target, text));
    return queueRef.current;
  };
  const saveNowRef = useRef(saveNow);
  saveNowRef.current = saveNow;

  useEffect(() => {
    const current = sessionRef.current;
    if (current.isOpening && text) {
      // What was just opened is what the server has.
      current.isOpening = false;
      current.savedText = text;
      refresh((count) => count + 1);
      return;
    }
    if (!hasChanges) return;
    const timer = setTimeout(() => saveNowRef.current(), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, hasChanges]);

  // Leaving the page saves the last change. Closing the tab asks first.
  useEffect(() => () => { saveNowRef.current(); }, []);
  useEffect(() => {
    if (!hasChanges) return;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChanges]);

  const start = (next) => {
    sessionRef.current = { ...newSession(), ...next };
    setStatus(next?.id ? "saved" : "idle");
    setMessage("");
  };

  return {
    paperId: session.id,
    downloadedAt: session.downloadedAt,
    isLocked,
    hasChanges,
    status,
    message,
    saveNow,
    /** Goes on with a paper from the server, whose content is put on screen in the same update. */
    open: ({ id, revision, downloadedAt }) => start({ id, revision, downloadedAt, isOpening: true }),
    /** Whatever is on screen next is saved as a paper of its own. */
    startNew: () => start(),
    markDownloaded: async () => {
      const target = sessionRef.current;
      if (!(await saveNow()) || !target.id || target.downloadedAt) return;
      try {
        const { data } = await markPaperDownloadedApi(assessmentId, target.id);
        Object.assign(target, data.data);
        refresh((count) => count + 1);
      } catch (err) {
        console.warn("[PhysicalPaperModal] The download could not be noted:", getErrorMessage(err));
      }
    },
  };
}
