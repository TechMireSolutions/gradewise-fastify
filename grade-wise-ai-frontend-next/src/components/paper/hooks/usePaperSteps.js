import { useState } from "react";
import { LANGUAGE_OPTIONS, getTranslation } from "@/utils/translations.js";
import { getQuestionProblem, toPrintedQuestions, toSavedQuestions } from "../paperModalHelpers.js";
import { getEmptyPassages, toPrintedPassages } from "../paperPassages.js";
import { toPrintRequest } from "../paperSettings.js";
import usePaperAssessment from "./usePaperAssessment.js";
import usePaperQuestions from "./usePaperQuestions.js";
import usePaperSaving from "./usePaperSaving.js";
import usePaperSettings from "./usePaperSettings.js";
import useSavedPapers from "./useSavedPapers.js";

const getAssessmentLanguage = (assessment) => {
  const language = (assessment?.language || "").toLowerCase();
  return LANGUAGE_OPTIONS.some((option) => option.value === language) ? language : "en";
};

/** Moves the paper dialog between its steps: saved papers, language, form, questions and preview. */
export default function usePaperSteps({ assessmentId, assessmentTitle, assessment: given }) {
  const assessment = usePaperAssessment(given, assessmentId);
  /** Null until a step is chosen: the dialog opens on the saved papers when there are any. */
  const [chosenStep, setStep] = useState(null);
  const [language, setLanguage] = useState(() => getAssessmentLanguage(assessment));
  const [request, setRequest] = useState(null);
  const [showProblems, setShowProblems] = useState(false);
  /** The step that was asked for when loading the questions failed. */
  const [wanted, setWanted] = useState("questions");

  const source = usePaperQuestions({ assessmentId, assessment });
  const paper = usePaperSettings({ assessment, assessmentTitle, questions: source.questions, language });
  const t = (key) => getTranslation(language, key);

  const { examTitle, subjectName } = paper.chosen;
  const saving = usePaperSaving({
    assessmentId,
    body: source.questions && {
      title: (examTitle.trim() || subjectName.trim() || assessmentTitle || "Paper").slice(0, 200),
      language,
      // The logo stays in this browser.
      settings: { ...paper.chosen, logo: undefined },
      questions: toSavedQuestions(source.questions),
      passages: source.passages,
    },
  });

  const showPaper = (saved) => {
    saving.open(saved);
    setLanguage(saved.language);
    paper.restore(saved.settings);
    source.restore(saved);
    setShowProblems(false);
    setStep("form");
  };
  const savedPapers = useSavedPapers({ assessmentId, onOpen: showPaper });
  const hasPapers = savedPapers.papers.length > 0 || Boolean(savedPapers.error);
  const step = chosenStep ?? (savedPapers.isLoading || hasPapers ? "papers" : "language");

  /** Saves the paper on screen and clears it. Stays when it could not be saved. */
  const leavePaper = async () => {
    if (!(await saving.saveNow())) return false;
    source.reset();
    saving.startNew();
    return true;
  };

  const showPapers = async () => {
    if (!(await leavePaper())) return;
    savedPapers.refetch();
    setStep("papers");
  };

  const startNewPaper = () => {
    paper.restore(null);
    setLanguage(getAssessmentLanguage(assessment));
    setStep("language");
  };

  const chooseLanguage = async (next) => {
    // The questions are written in the paper's language, so another one is another paper.
    if (next !== language && !(await leavePaper())) return;
    setLanguage(next);
    setStep("form");
  };

  const openQuestions = async () => {
    setWanted("questions");
    if (await source.load(language)) setStep("questions");
  };

  const openPreview = async () => {
    // The settings live on the form, so what is missing is shown there.
    if (step !== "form" && Object.keys(paper.missing).length > 0) setStep("form");
    if (!paper.validate()) return;
    setWanted("preview");
    const loaded = await source.load(language);
    if (!loaded) return;
    const { questions, passages } = loaded;
    if (getEmptyPassages(questions, passages).length > 0 || questions.some((question) => getQuestionProblem(question, language))) {
      setShowProblems(true);
      setStep("questions");
      return;
    }
    const printed = toPrintedPassages(toPrintedQuestions(questions, language), passages);
    setRequest({ ...toPrintRequest(paper.getSettings(questions), printed.questions, language, t), passages: printed.passages });
    setStep("preview");
  };

  const writeQuestions = () => {
    source.startBlank();
    setShowProblems(false);
    setStep("questions");
  };

  return {
    step,
    setStep,
    language,
    assessment,
    chooseLanguage,
    paper,
    source,
    saving,
    savedPapers,
    canShowPapers: hasPapers || Boolean(saving.paperId),
    showPapers,
    startNewPaper,
    request,
    showProblems,
    openQuestions,
    openPreview,
    retry: wanted === "preview" ? openPreview : openQuestions,
    writeQuestions,
    t,
  };
}
