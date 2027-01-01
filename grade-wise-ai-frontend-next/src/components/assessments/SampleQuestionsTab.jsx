import { Fragment } from "react";
import { cn } from "@/lib/cn.js";
import EmptyState from "@/components/ui/EmptyState.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import BusyNotice from "@/components/ui/BusyNotice.jsx";
import LanguagePicker from "./LanguagePicker.jsx";
import PreviewPassage from "./PreviewPassage.jsx";
import QuestionCard from "./QuestionCard.jsx";
import FailedLinksNotice from "./FailedLinksNotice.jsx";
import PageCoverageNotice from "./PageCoverageNotice.jsx";
import { Button } from "@/components/ui/index.js";
import { statusTone } from "@/lib/ui.js";
import { FiList } from "react-icons/fi";

const isAboutPassage = ({ passage }) => passage !== null && passage !== undefined;

function SampleQuestionsTab({ preview, questionError, loading, selectedLanguage, onLanguageChange, onRetry }) {
  const { questions = [], passages = [], unwrittenCount = 0, pageCoverage, failedLinks } = preview ?? {};
  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-foreground">
              Sample Questions
            </h2>
            <p className={cn("text-muted-foreground", "text-sm", "mt-1")}>What students will see during the assessment</p>
          </div>
          <LanguagePicker label="Question language" value={selectedLanguage} onChange={onLanguageChange} />
        </div>
      </div>

      {questionError ? (
        <ErrorState title="Failed to generate preview questions" message={questionError} onRetry={onRetry} />
      ) : loading ? (
        <BusyNotice>
          <p>Generating real sample questions from AI...</p>
        </BusyNotice>
      ) : questions.length > 0 ? (
        <div className="space-y-4 sm:space-y-6">
          <FailedLinksNotice links={failedLinks} />
          <PageCoverageNotice coverage={pageCoverage} />
          {unwrittenCount > 0 && (
            <div role="status" className={cn("flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm", statusTone.warning)}>
              <p className="min-w-0 flex-1 text-pretty">
                The AI could not write {unwrittenCount} of {questions.length} questions. This can be a temporary problem.
              </p>
              <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
                Try again
              </Button>
            </div>
          )}
          {questions.map((question, index) => (
            <Fragment key={index}>
              {isAboutPassage(question) && question.passage !== questions[index - 1]?.passage && (
                <PreviewPassage passage={passages[question.passage]} number={question.passage + 1} selectedLanguage={selectedLanguage} />
              )}
              <QuestionCard question={question} index={index} selectedLanguage={selectedLanguage} />
            </Fragment>
          ))}
        </div>
      ) : (
        <div className="py-12">
          <EmptyState
            icon={FiList}
            title="No questions yet"
            description="Sample questions will appear here once the AI generates them for preview."
          />
        </div>
      )}
    </div>
  );
}

export default SampleQuestionsTab;
