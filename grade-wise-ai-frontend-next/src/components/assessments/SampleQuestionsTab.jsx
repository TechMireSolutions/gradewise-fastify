import { cn } from "@/lib/cn.js";
import EmptyState from "@/components/ui/EmptyState.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import BusyNotice from "@/components/ui/BusyNotice.jsx";
import LanguagePicker from "./LanguagePicker.jsx";
import QuestionCard from "./QuestionCard.jsx";
import { FiList } from "react-icons/fi";

function SampleQuestionsTab({ questions, questionError, loading, selectedLanguage, onLanguageChange, onRetry }) {
  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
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
      ) : questions && questions.length > 0 ? (
        <div className="space-y-4 sm:space-y-6">
          {questions.map((question, index) => (
            <QuestionCard key={index} question={question} index={index} selectedLanguage={selectedLanguage} />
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
