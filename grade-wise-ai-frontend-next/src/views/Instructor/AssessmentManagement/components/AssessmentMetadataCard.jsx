import { FiFileText } from "react-icons/fi";
import { FormFieldError, Input, Label } from "@/components/ui/index.js";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { cn } from "@/lib/cn.js";
import FormSectionCard from "./FormSectionCard.jsx";

/** The title. `children` are what else is asked first, such as who the assessment is for. */
export default function AssessmentMetadataCard({
  title = "",
  error,
  onChange,
  onBlur,
  disabled = false,
  titlePlaceholder = "e.g., Computer Systems Final Exam",
  children,
}) {
  const titleLength = String(title || "").length;
  return (
    <FormSectionCard id="details-title" icon={FiFileText} title="Assessment Details" description="Students see this title">
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <Label htmlFor="title" className="mb-0">
            Assessment Title{" "}
            <span className="text-red-700 dark:text-red-400" aria-hidden="true">
              *
            </span>
          </Label>
          <span
            className={cn(
              "text-xs tabular-nums",
              titleLength > ASSESSMENT_LIMITS.MAX_TITLE ? "text-red-700 dark:text-red-400 font-semibold" : "text-muted-foreground"
            )}
          >
            {titleLength} / {ASSESSMENT_LIMITS.MAX_TITLE}
          </span>
        </div>
        <Input
          type="text"
          name="title"
          id="title"
          hasIcon={false}
          maxLength={ASSESSMENT_LIMITS.MAX_TITLE}
          value={title}
          error={Boolean(error)}
          aria-describedby={error ? "title-error" : undefined}
          onChange={onChange}
          onBlur={() => onBlur("title")}
          placeholder={titlePlaceholder}
          required
          disabled={disabled}
        />
        <FormFieldError id="title-error" message={error} />
      </div>
      {children}
    </FormSectionCard>
  );
}
