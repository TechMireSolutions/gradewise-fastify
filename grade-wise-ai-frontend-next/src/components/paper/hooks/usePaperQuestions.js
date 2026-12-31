import { useEffect, useRef, useState } from "react";
import useAssessmentStore from "@/features/assessments/store.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { withIds } from "../questionOrder.js";
import { buildBlankQuestions, normalizeLoadedQuestions } from "../paperModalHelpers.js";

/**
 * The questions to print. They are generated once and then shared by the editor
 * and every PDF, so changing the layout never asks the AI again.
 */
export default function usePaperQuestions({ assessmentId, assessment }) {
  const fetchPreviewQuestions = useAssessmentStore((state) => state.fetchPreviewQuestions);
  const [questions, setQuestions] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  // Counts requests, so that an answer for a language no longer chosen is ignored.
  const requestRef = useRef(0);

  useEffect(() => () => { requestRef.current += 1; }, []);

  /** Returns the questions, or null when they could not be loaded or are no longer wanted. */
  const load = async (language) => {
    if (questions) return questions;
    const request = ++requestRef.current;
    const isCurrent = () => request === requestRef.current;
    setLoading(true);
    setError("");
    try {
      const { questions: loaded, pageCoverage, failedLinks = [] } = await fetchPreviewQuestions(assessmentId, language);
      if (!isCurrent()) return null;
      if (!loaded?.length) throw new Error("No questions were generated.");
      const normalized = withIds(normalizeLoadedQuestions(loaded, assessment, language));
      setWarning(
        [pageCoverage?.warning, ...failedLinks.map(({ url, message }) => `${url} could not be read. ${message}`)]
          .filter(Boolean)
          .join(" ")
      );
      setQuestions(normalized);
      return normalized;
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
  };

  const reset = () => {
    requestRef.current += 1;
    setQuestions(null);
    setLoading(false);
    setError("");
    setWarning("");
  };

  /** Shows the questions of a saved paper instead of asking the AI. */
  const restore = (saved) => {
    reset();
    setQuestions(withIds(saved));
  };

  return { questions, setQuestions, restore, loading, error, warning, load, startBlank, reset, dismissError: () => setError("") };
}
