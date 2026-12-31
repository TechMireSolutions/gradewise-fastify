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
  FaFileAlt,
  FaUsers,
} from "react-icons/fa";
import PaperField, { AutoFillButton } from "./PaperField.jsx";
import { hasOtherTotal } from "./paperSettings.js";
import PaperLogoField from "./PaperLogoField.jsx";

/** What the paper's header says. `paper` comes from `usePaperSettings`. */
export default function PaperFormFields({ paper, t }) {
  const { settings, facts, errors, setField, isAutomatic } = paper;

  const field = (name) => ({
    id: name,
    label: t(name),
    value: settings[name],
    onChange: (event) => setField(name, event.target.value),
    error: errors[name] && t(errors[name]),
  });

  const automaticButton = (name, automaticValue) =>
    !isAutomatic[name] && automaticValue ? (
      <AutoFillButton
        icon={FaCalculator}
        onClick={() => setField(name, null)}
        className="text-primary"
      >
        {t("useAuto")}: {automaticValue}
      </AutoFillButton>
    ) : null;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PaperField {...field("instituteName")} icon={FaUniversity} isWide placeholder={t("instituteNamePlaceholder")} />
      <PaperField {...field("teacherName")} icon={FaChalkboardTeacher} isWide placeholder={t("teacherNamePlaceholder")} />
      <PaperField {...field("subjectName")} icon={FaBook} isWide placeholder={t("subjectNamePlaceholder")} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        <PaperField {...field("examTitle")} label={`${t("examTitle")} (${t("optional")})`} icon={FaFileAlt} maxLength={120} placeholder={t("examTitlePlaceholder")} />
        <PaperField {...field("className")} label={`${t("className")} (${t("optional")})`} icon={FaUsers} maxLength={60} placeholder={t("classNamePlaceholder")} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        <PaperField {...field("paperDate")} icon={FaCalendarAlt} type="date" />
        <PaperField {...field("paperTime")} label={`${t("paperTime")} (${t("optional")})`} icon={FaClock} type="time" />
        <PaperField
          {...field("paperDuration")}
          icon={FaHourglass}
         
          placeholder={t("durationPlaceholder")}
          aside={automaticButton("paperDuration", facts.duration)}
        />
        <PaperField
          {...field("totalMarks")}
          icon={FaStar}
         
          type="number"
          inputMode="decimal"
          min="1"
          step="any"
          hint={hasOtherTotal(settings, facts) ? t("marksDiffer").replace("{total}", facts.totalMarks) : ""}
          aside={automaticButton("totalMarks", facts.totalMarks)}
        />
      </div>

      <PaperLogoField value={settings.logo} onChange={(logo) => setField("logo", logo)} t={t} />
      <PaperField {...field("notes")} icon={FaStickyNote} type="textarea" isWide rows={3} placeholder={t("notesPlaceholder")} />
    </div>
  );
}
