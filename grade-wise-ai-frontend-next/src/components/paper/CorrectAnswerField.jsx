import { examInputSmall, examTextSmall } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";
import { Input, Select } from "@/components/ui";
import { isRTLLanguage } from "@/utils/translations.js";
import { OPTION_LETTERS, getChosenOptions, getPaperBody, toggleChosenOption } from "./paperModalHelpers.js";

/** Ticks every right choice of a question that can have several. */
function RightChoices({ question, index, editor, t }) {
  const chosen = getChosenOptions(question);
  return (
    <fieldset className="border-t border-border/50 pt-3">
      <legend className="sr-only">{t("correctAnswers")}</legend>
      <p aria-hidden="true" className="mb-1 text-xs font-semibold text-muted-foreground">{t("correctAnswers")}</p>
      <div className="flex flex-wrap gap-x-5">
        {question.options.map((option, i) =>
          option.trim() ? (
            <label key={i} className={cn("flex min-h-11 min-w-0 cursor-pointer items-center gap-2 text-sm text-foreground", examTextSmall)}>
              <input
                type="checkbox"
                checked={chosen.includes(option.trim())}
                onChange={() => editor.update(index, { correctAnswer: toggleChosenOption(question, option) })}
                className="size-4 shrink-0 accent-primary"
              />
              <span className="min-w-0 break-words">{OPTION_LETTERS[i]}. {option}</span>
            </label>
          ) : null
        )}
      </div>
    </fieldset>
  );
}

/** The unit that is printed beside the line for a number. */
function UnitInput({ question, index, editor, t }) {
  const id = `paper-q-unit-${index}`;
  return (
    <>
      <label htmlFor={id} className="text-xs font-semibold text-muted-foreground">
        {t("unit")}
      </label>
      <Input
        id={id}
        hasIcon={false}
        className={examInputSmall}
        value={question.options?.[0] ?? ""}
        onChange={(event) => editor.update(index, { options: event.target.value ? [event.target.value] : [] })}
        dir="auto"
      />
    </>
  );
}

/** Picks the right choice, or takes a typed answer for questions without choices. */
export default function CorrectAnswerField({ question, index, language, editor, t }) {
  const id = `paper-q-answer-${index}`;
  const { questionType, options, correctAnswer } = question;
  const body = getPaperBody(questionType);
  const isGap = body === "gap";
  const isNumber = body === "number";
  const isPlainTrueFalse = body === "true_false" && options[0] === "True";
  const setAnswer = (event) => editor.update(index, { correctAnswer: event.target.value });

  if (body === "checkboxes") return <RightChoices question={question} index={index} editor={editor} t={t} />;

  return (
    <div className="grid gap-1.5 border-t border-border/50 pt-3 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-3">
      <label htmlFor={id} className="text-xs font-semibold text-muted-foreground">
        {t("correctAnswer")}
      </label>
      {options && !isGap && !isNumber ? (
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
          dir={isRTLLanguage(language) && !isNumber ? "rtl" : "ltr"}
        />
      )}
      {isNumber && <UnitInput question={question} index={index} editor={editor} t={t} />}
    </div>
  );
}
