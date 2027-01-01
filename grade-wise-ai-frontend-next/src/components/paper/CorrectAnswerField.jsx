import { examInputSmall, examTextSmall } from "@/lib/ui.js";
import { Input, Select } from "@/components/ui";
import { isRTLLanguage } from "@/utils/translations.js";
import { OPTION_LETTERS, getPaperBody } from "./paperModalHelpers.js";

/** Picks the right choice, or takes a typed answer for questions without choices. */
export default function CorrectAnswerField({ question, index, language, editor, t }) {
  const id = `paper-q-answer-${index}`;
  const { questionType, options, correctAnswer } = question;
  const isGap = getPaperBody(questionType) === "gap";
  const isPlainTrueFalse = getPaperBody(questionType) === "true_false" && options[0] === "True";
  const setAnswer = (event) => editor.update(index, { correctAnswer: event.target.value });

  return (
    <div className="grid gap-1.5 border-t border-border/50 pt-3 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-3">
      <label htmlFor={id} className="text-xs font-semibold text-muted-foreground">
        {t("correctAnswer")}
      </label>
      {options && !isGap ? (
        <Select id={id} value={options.includes(correctAnswer) ? correctAnswer : ""} onChange={setAnswer} className={examTextSmall}>
          <option value="">{t("notSet")}</option>
          {options.map((option, i) =>
            option.trim() ? (
              <option key={i} value={option}>
                {isPlainTrueFalse ? t(i === 0 ? "trueLabel" : "falseLabel") : `${OPTION_LETTERS[i]}. ${option}`}
              </option>
            ) : null
          )}
        </Select>
      ) : (
        <Input
          id={id}
          hasIcon={false}
          className={examInputSmall}
          value={correctAnswer}
          onChange={setAnswer}
          placeholder={t(isGap ? "blanksAnswerHint" : "answerHint")}
          dir={isRTLLanguage(language) ? "rtl" : "ltr"}
        />
      )}
    </div>
  );
}
