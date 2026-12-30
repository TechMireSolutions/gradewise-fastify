import {
  FaUniversity,
  FaChalkboardTeacher,
  FaBook,
  FaCalendarAlt,
  FaClock,
  FaStickyNote,
  FaHourglass,
  FaStar,
  FaCalculator,
} from "react-icons/fa";
import { getTranslation } from "@/utils/translations.js";
import PaperField, { AutoFillButton, PresetChips } from "./PaperField.jsx";

const DURATION_PRESETS = ["30 Mins", "45 Mins", "1 Hour", "1.5 Hours", "2 Hours", "3 Hours"].map(
  (value) => ({ value, label: value })
);

const TIME_PRESETS = [
  { value: "08:30", label: "08:30 AM" },
  { value: "09:00", label: "09:00 AM" },
  { value: "10:00", label: "10:00 AM" },
  { value: "11:30", label: "11:30 AM" },
  { value: "14:00", label: "02:00 PM" },
  { value: "15:30", label: "03:30 PM" },
];

const PaperFormFields = ({
  form,
  onChange,
  language = "en",
  onSetField,
  calculatedMarks,
  calculatedDuration,
}) => {
  const t = (key) => getTranslation(language, key);

  const updateField = (name, value) => {
    if (onSetField) {
      onSetField(name, value);
    } else if (onChange) {
      onChange({ target: { name, value } });
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PaperField
        id="instituteName"
        label={t("instituteName")}
        icon={FaUniversity}
        tone="indigo"
        isWide
        placeholder={t("instituteNamePlaceholder")}
        value={form.instituteName || ""}
        onChange={onChange}
      />
      <PaperField
        id="teacherName"
        label={t("teacherName")}
        icon={FaChalkboardTeacher}
        tone="emerald"
        isWide
        placeholder={t("teacherNamePlaceholder")}
        value={form.teacherName || ""}
        onChange={onChange}
      />
      <PaperField
        id="subjectName"
        label={t("subjectName")}
        icon={FaBook}
        tone="purple"
        isWide
        placeholder={t("subjectNamePlaceholder")}
        value={form.subjectName || ""}
        onChange={onChange}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        <PaperField
          id="paperDate"
          label={t("paperDate")}
          icon={FaCalendarAlt}
          tone="orange"
          type="date"
          value={form.paperDate || ""}
          onChange={onChange}
        />
        <PaperField
          id="paperTime"
          label={t("paperTime")}
          icon={FaClock}
          tone="rose"
          type="time"
          value={form.paperTime || "10:00"}
          onChange={onChange}
          aside={<span className="text-xs text-muted-foreground">{t("quickSlots")}</span>}
        >
          <PresetChips
            dir="ltr"
            presets={TIME_PRESETS}
            value={form.paperTime}
            tone="rose"
            onSelect={(value) => updateField("paperTime", value)}
          />
        </PaperField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        <PaperField
          id="paperDuration"
          label={t("paperDuration")}
          icon={FaHourglass}
          tone="teal"
          placeholder={t("durationPlaceholder")}
          value={form.paperDuration || ""}
          onChange={onChange}
          aside={
            calculatedDuration ? (
              <AutoFillButton
                icon={FaHourglass}
                onClick={() => updateField("paperDuration", calculatedDuration)}
                className="text-teal-700 dark:text-teal-400"
                title="Populate duration from question blocks"
              >
                {t("autoLabel")}: {calculatedDuration}
              </AutoFillButton>
            ) : (
              <span className="text-xs text-muted-foreground">{t("quickSelect")}</span>
            )
          }
        >
          <PresetChips
            presets={DURATION_PRESETS}
            value={form.paperDuration}
            tone="teal"
            onSelect={(value) => updateField("paperDuration", value)}
          />
        </PaperField>

        <PaperField
          id="totalMarks"
          label={t("totalMarks")}
          icon={FaStar}
          tone="violet"
          type="number"
          inputMode="decimal"
          placeholder={calculatedMarks ? `e.g. ${calculatedMarks}` : "e.g. 100"}
          min="1"
          step="any"
          value={form.totalMarks ?? ""}
          onChange={onChange}
          aside={
            calculatedMarks > 0 && (
              <AutoFillButton
                icon={FaCalculator}
                onClick={() => updateField("totalMarks", String(calculatedMarks))}
                className="text-violet-600 dark:text-violet-400"
                title="Populate total marks from question blocks"
              >
                Auto: {calculatedMarks}
              </AutoFillButton>
            )
          }
        >
          <p className="text-xs text-muted-foreground mt-1.5">
            Enter total marks or use the auto-calculated score derived from questions.
          </p>
        </PaperField>
      </div>

      <PaperField
        id="notes"
        label={t("notes")}
        icon={FaStickyNote}
        tone="amber"
        type="textarea"
        isWide
        rows={3}
        placeholder={t("notesPlaceholder")}
        value={form.notes || ""}
        onChange={onChange}
      />
    </div>
  );
};

export default PaperFormFields;
