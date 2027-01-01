import { useEffect, useRef, useState } from "react";
import useAssessmentStore from "@/features/assessments/store.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { withIds } from "../questionOrder.js";
import { buildBlankQuestions, normalizeLoadedQuestions } from "../paperModalHelpers.js";
import { normalizePassages } from "../paperPassages.js";

/**
 * The questions to print, and the passages that some are about. They are generated once and then shared by the editor
 * and every PDF, so changing the layout never asks the AI again.
 */
export default function usePaperQuestions({ assessmentId, assessment }) {
  const fetchPreviewQuestions = useAssessmentStore((state) => state.fetchPreviewQuestions);
  const [questions, setQuestions] = useState(null);
  const [passages, setPassages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  // Counts requests, so that an answer for a language no longer chosen is ignored.
  const requestRef = useRef(0);

  useEffect(() => () => { requestRef.current += 1; }, []);

  /** Returns `{ questions, passages }`, or null when they could not be loaded or are no longer wanted. */
  const load = async (language) => {
    if (questions) return { questions, passages };
    const request = ++requestRef.current;
    const isCurrent = () => request === requestRef.current;
    setLoading(true);
    setError("");
    try {
      const { questions: loaded, passages: texts, pageCoverage, failedLinks = [] } = await fetchPreviewQuestions(assessmentId, language);
      if (!isCurrent()) return null;
      if (!loaded?.length) throw new Error("No questions were generated.");
      const normalized = withIds(normalizeLoadedQuestions(loaded, assessment, language));
      setWarning(
        [pageCoverage?.warning, ...failedLinks.map(({ url, message }) => `${url} could not be read. ${message}`)]
          .filter(Boolean)
          .join(" ")
      );
      const normalizedPassages = normalizePassages(texts);
      setQuestions(normalized);
      setPassages(normalizedPassages);
      return { questions: normalized, passages: normalizedPassages };
    } catch (err) {
      if (isCurrent()) setError(getErrorMessage(err, "The questions could not be loaded."));
      return null;
    } finally {
      if (isCurrent()) setLoading(false);
    }
  };

  const startBlank = () => {
    setError("");
    setQuestions(withIds(buildBlankQuestions(assessment)));
    setPassages(normalizePassages(assessment?.passages));
  };

  const reset = () => {
    requestRef.current += 1;
    setQuestions(null);
    setPassages([]);
    setLoading(false);
    setError("");
    setWarning("");
  };

  /** Shows a saved paper instead of asking the AI. */
  const restore = (saved) => {
    reset();
    setQuestions(withIds(saved.questions));
    setPassages(normalizePassages(saved.passages));
  };

  const changePassage = (place, patch) =>
    setPassages((current) => current.map((passage, index) => (index === place ? { ...passage, ...patch } : passage)));

  return { questions, setQuestions, passages, changePassage, restore, loading, error, warning, load, startBlank, reset, dismissError: () => setError("") };
}
