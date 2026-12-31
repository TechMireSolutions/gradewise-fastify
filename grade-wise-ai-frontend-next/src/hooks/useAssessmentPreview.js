import { useState, useEffect, useCallback, useRef } from "react";
import useAssessmentStore from "@/features/assessments/store.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

function useAssessmentPreview(assessmentId) {
  const { getAssessmentById, fetchPreviewQuestions, getAIPrompt } = useAssessmentStore();

  const [assessment, setAssessment] = useState(null);
  /** The sample questions, and what the AI could not read or write. */
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [questionError, setQuestionError] = useState(null);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [aiPromptLoading, setAiPromptLoading] = useState(true);
  const [aiPromptError, setAiPromptError] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState(null);
  const [promptLanguage, setPromptLanguage] = useState(null);
  const [aiPromptsByLang, setAiPromptsByLang] = useState({});
  // Only the newest request of each kind may change what is shown.
  const latestPrompt = useRef(0);
  const latestQuestions = useRef(0);

  // Load assessment data
  const loadAssessment = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAssessmentById(assessmentId);
      setAssessment(data);
      const defaultLang = data?.language || "all";
      setSelectedLanguage((prev) => prev || defaultLang);
      setPromptLanguage((prev) => prev || defaultLang);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, "The assessment could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [assessmentId, getAssessmentById]);

  useEffect(() => {
    loadAssessment();
  }, [loadAssessment]);

  const loadAIPrompt = useCallback(async (language) => {
    const run = ++latestPrompt.current;
    if (aiPromptsByLang[language]) {
      setAiPromptLoading(false);
      return;
    }

    setAiPromptLoading(true);
    setAiPromptError(null);
    try {
      const data = await getAIPrompt(assessmentId, language);
      if (data) setAiPromptsByLang((prev) => ({ ...prev, [language]: data }));
    } catch (err) {
      if (latestPrompt.current === run) setAiPromptError(getErrorMessage(err, "The AI prompt could not be loaded."));
    } finally {
      if (latestPrompt.current === run) setAiPromptLoading(false);
    }
  }, [assessmentId, aiPromptsByLang, getAIPrompt]);

  // Load preview questions in the given language
  const loadPreviewQuestions = useCallback(async (language) => {
    if (!assessment || !language) return;

    const run = ++latestQuestions.current;
    const isLatest = () => latestQuestions.current === run;
    setQuestionsLoading(true);
    setQuestionError(null);
    try {
      const loaded = await fetchPreviewQuestions(assessmentId, language);
      if (!isLatest()) return;
      if (!loaded.questions?.length) {
        throw new Error("The AI returned no sample questions.");
      }
      setPreview(loaded);
    } catch (err) {
      if (!isLatest()) return;
      setQuestionError(getErrorMessage(err, "Sample questions could not be generated."));
      setPreview(null);
    } finally {
      if (isLatest()) setQuestionsLoading(false);
    }
  }, [assessment, assessmentId, fetchPreviewQuestions]);

  const selectLanguage = useCallback((language) => {
    setSelectedLanguage(language);
    setPreview(null);
    setQuestionError(null);
  }, []);

  return {
    assessment,
    preview,
    loading,
    error,
    loadAssessment,
    questionError,
    questionsLoading,
    aiPrompt: aiPromptsByLang[promptLanguage] ?? null,
    aiPromptLoading,
    aiPromptError,
    selectedLanguage,
    selectLanguage,
    promptLanguage,
    selectPromptLanguage: setPromptLanguage,
    loadPreviewQuestions,
    loadAIPrompt,
  };
}

export default useAssessmentPreview;
