import { cn } from "@/lib/cn.js";
import { btn, card, page, pageInner } from "@/lib/ui.js";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { FaArrowLeft } from "react-icons/fa";
import ErrorState from "@/components/ui/ErrorState.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import PageLoader from "@/components/ui/PageLoader.jsx";
import {
  AssessmentHeader,
  AssessmentInfoCard,
  PromptTab,
  SampleQuestionsTab,
} from "@/components/assessments";
import useAssessmentPreview from "@/hooks/useAssessmentPreview.js";
import useAssessmentStore from "@/features/assessments/store.js";
import { generateAIPrompt } from "@/utils/promptGenerator.js";
import { TabList, TabPanel } from "@/components/ui/Tabs.jsx";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import toast from "react-hot-toast";
import { useByokPolicy, useGeminiKeyStatus } from "@/hooks/useByokPolicy.js";

const PREVIEW_TABS = [
  { value: "prompt", label: "Full AI Prompt" },
  { value: "assessment", label: "Sample Assessment" },
];

function AssessmentPreview() {
  const { id } = useParams();
  const router = useRouter();
  const [tab, setTab] = useState("prompt");
  const [copied, setCopied] = useState(false);
  const [isCloning, setIsCloning] = useState(false);
  const { cloneAssessment } = useAssessmentStore();
  const { data: byokPolicy } = useByokPolicy();
  const { data: geminiKeyStatus } = useGeminiKeyStatus("instructor");

  const {
    assessment,
    questions,
    loading,
    error,
    loadAssessment,
    questionError,
    questionsLoading,
    aiPrompt,
    aiPromptLoading,
    selectedLanguage,
    selectLanguage,
    promptLanguage,
    selectPromptLanguage,
    loadPreviewQuestions,
    loadAIPrompt
  } = useAssessmentPreview(id);

  // Load questions when switching to assessment tab
  useEffect(() => {
    if (tab === "assessment" && assessment && selectedLanguage) {
      loadPreviewQuestions(selectedLanguage);
    }
  }, [tab, assessment, selectedLanguage, loadPreviewQuestions]);

  // Load the real AI prompt when switching to prompt tab
  useEffect(() => {
    if (tab === "prompt" && assessment && promptLanguage) {
      loadAIPrompt(promptLanguage);
    }
  }, [tab, assessment, promptLanguage, loadAIPrompt]);

  const handleCopyPrompt = async () => {
    if (!assessment) return;

    let promptText;
    if (aiPrompt?.unifiedPrompt) {
      promptText = aiPrompt.unifiedPrompt;
    } else if (aiPrompt?.blocks?.length > 0) {
      promptText = aiPrompt.blocks
        .map((b, i) => `--- Block ${i + 1} (${b.questionType} x${b.questionCount}) ---\n${b.prompt}`)
        .join("\n\n");
    } else {
      promptText = generateAIPrompt(assessment, promptLanguage || selectedLanguage);
    }
    try {
      await navigator.clipboard.writeText(promptText);
    } catch {
      toast.error("The prompt could not be copied. Select the text and copy it yourself.");
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleClone = async () => {
    if (!id || isCloning) return;
    setIsCloning(true);
    try {
      const cloned = await cloneAssessment(id);
      if (cloned?.id) {
        toast.success("Assessment cloned successfully!");
        router.push(`/instructor/assessments/${cloned.id}/edit`);
      }
    } catch {
      toast.error("Failed to clone assessment");
    } finally {
      setIsCloning(false);
    }
  };

  if (loading) {
    return <PageLoader message="Loading assessment..." />;
  }

  if (error) {
    return (
      <div className={page}>
        <AmbientBackground />
        <MainLandmark className={pageInner}>
          <PageHeader eyebrow="Instructor Portal" title="Assessment Preview">
            <Link href="/instructor/assessments" className={btn.secondary}>
              <FaArrowLeft aria-hidden="true" /> Back to Assessments
            </Link>
          </PageHeader>
          <ErrorState title="Could not load this assessment" message={error} onRetry={loadAssessment} />
        </MainLandmark>
      </div>
    );
  }

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>

        <AssessmentHeader
          assessmentId={id}
          isExecuted={assessment?.is_executed}
          onClone={handleClone}
          isCloning={isCloning}
        />
        <AssessmentInfoCard assessment={assessment} />

        {byokPolicy?.instructor === "required" &&
          geminiKeyStatus &&
          !geminiKeyStatus.hasGeminiApiKey && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300 text-pretty"
            >
              Super Admin requires your own Gemini API key before generating sample questions.{" "}
              <Link href="/profile" className="font-semibold underline underline-offset-2">
                Add it in Profile
              </Link>
              .
            </div>
          )}

        {/* Tabs */}
        <div className={cn(card, "shadow-2xl", "overflow-hidden")}>
          <div className="border-b border-border bg-input p-3 sm:px-6">
            <TabList id="preview" label="Assessment preview" tabs={PREVIEW_TABS} value={tab} onChange={setTab} />
          </div>

          <TabPanel id="preview" value={tab} className="p-4 sm:p-6 lg:p-8">
            {tab === "prompt" && (
              <PromptTab
                assessment={assessment}
                aiPrompt={aiPrompt}
                aiPromptLoading={aiPromptLoading}
                copied={copied}
                onCopy={handleCopyPrompt}
                selectedLanguage={promptLanguage || selectedLanguage || "en"}
                onLanguageChange={selectPromptLanguage}
              />
            )}

            {tab === "assessment" && (
              <SampleQuestionsTab
                questions={questions}
                questionError={questionError}
                loading={questionsLoading || (questions.length === 0 && !questionError)}
                selectedLanguage={selectedLanguage}
                onLanguageChange={selectLanguage}
                onRetry={() => loadPreviewQuestions(selectedLanguage)}
              />
            )}
          </TabPanel>
        </div>

        {/* Back Button */}
        <div className="mt-6 sm:mt-8 text-center">
          <Link
            href="/instructor/assessments"
            className={btn.secondary}
          >
            <FaArrowLeft />
            <span>Back to Assessments</span>
          </Link>
        </div>
      </MainLandmark>
    </div>
  );
}

export default AssessmentPreview;
