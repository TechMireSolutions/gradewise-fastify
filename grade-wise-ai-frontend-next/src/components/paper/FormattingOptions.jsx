import { FaClone, FaColumns, FaListOl } from "react-icons/fa";
import { Input, Label } from "@/components/ui";
import PaperSelectField from "./PaperSelectField.jsx";
import SectionAttempts from "./SectionAttempts.jsx";
import { OptionGroup, Toggle, getOptionProps } from "./PaperOptionParts.jsx";
import { OPTION_LETTERS } from "./paperModalHelpers.js";
import { MAX_WATERMARK_LENGTH, WATERMARKS } from "./paperSettings.js";

const LINE_COUNTS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

function LayoutOptions({ paper, t }) {
  const { settings, setField } = paper;
  const { select } = getOptionProps(paper, t);
  const isA5 = settings.pageSize === "A5";

  return (
    <OptionGroup icon={FaColumns} title={t("layoutTitle")}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <PaperSelectField {...select("pageSize")} options={[["A4", "A4"], ["A5", "A5"], ["LETTER", "Letter"]]} />
        <PaperSelectField
          {...select("textSize")}
          options={[["small", t("sizeSmall")], ["normal", t("sizeNormal")], ["large", t("sizeLarge")]]}
        />
        <PaperSelectField
          {...select("columns", Number)}
          disabled={isA5}
          hint={isA5 ? t("a5Note") : ""}
          options={[[1, t("oneColumn")], [2, t("twoColumns")]]}
        />
        <PaperSelectField
          {...select("sectionStart")}
          options={[
            ["continue", t("startContinue")],
            ...(settings.columns === 2 ? [["column", t("startColumn")]] : []),
            ["page", t("startPage")],
          ]}
        />
        <PaperSelectField
          {...select("watermark")}
          options={WATERMARKS.map((value) => [value, t(`watermark_${value}`)])}
        />
        {settings.watermark === "custom" && (
          <div>
            <Label htmlFor="watermarkText">{t("watermarkText")}</Label>
            <Input
              id="watermarkText"
              hasIcon={false}
              maxLength={MAX_WATERMARK_LENGTH}
              value={settings.watermarkText}
              onChange={(event) => setField("watermarkText", event.target.value)}
            />
          </div>
        )}
      </div>
    </OptionGroup>
  );
}

function ContentOptions({ paper, t }) {
  const { settings, facts, setField } = paper;
  const { toggle } = getOptionProps(paper, t);

  return (
    <OptionGroup icon={FaListOl} title={t("contentTitle")}>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Toggle {...toggle("includeStudentInfo")} />
        <Toggle {...toggle("showMarksPerQuestion")} />
        <Toggle {...toggle("showMarksTable")} hint={t("marksTableHint")} />
      </div>
      {facts.hasAnswerLines && (
        <PaperSelectField
          id="shortAnswerLines"
          label={t("shortAnswerLines")}
          hint={facts.hasLongAnswers ? t("longAnswerLinesHint") : ""}
          value={settings.shortAnswerLines}
          onChange={({ target }) => setField("shortAnswerLines", target.value === "marks" ? "marks" : Number(target.value))}
          options={[["marks", t("linesByMarks")], ...LINE_COUNTS.map((count) => [count, count === 0 ? t("noLines") : count])]}
        />
      )}
      <SectionAttempts
        facts={facts}
        onChange={(attempts) => setField("sectionAttempts", attempts)}
        t={t}
      />
    </OptionGroup>
  );
}

function VersionOptions({ paper, t }) {
  const { hasBubbles } = paper.facts;
  const { select, toggle } = getOptionProps(paper, t);

  return (
    <OptionGroup icon={FaClone} title={t("versionsTitle")}>
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
        <PaperSelectField
          {...select("versionCount", Number)}
          label={t("versions")}
          hint={t("versionsHint")}
          options={[1, 2, 3, 4].map((count) => [
            count,
            count === 1 ? "1" : `${count} (${OPTION_LETTERS.slice(0, count).join(", ")})`,
          ])}
        />
        <Toggle
          {...toggle("includeAnswerSheet")}
          disabled={!hasBubbles}
          hint={t(hasBubbles ? "answerSheetKeyNote" : "answerSheetNote")}
        />
      </div>
    </OptionGroup>
  );
}

/** How the paper looks, what it shows and in how many versions. `paper` comes from `usePaperSettings`. */
export default function FormattingOptions({ paper, t }) {
  return (
    <>
      <LayoutOptions paper={paper} t={t} />
      <ContentOptions paper={paper} t={t} />
      <VersionOptions paper={paper} t={t} />
    </>
  );
}
