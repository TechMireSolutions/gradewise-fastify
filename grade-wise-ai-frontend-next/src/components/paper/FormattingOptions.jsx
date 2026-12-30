import { FaWrench, FaSlidersH } from "react-icons/fa";
import { getTranslation } from "@/utils/translations.js";
import { Input, Label, Select } from "@/components/ui";

const LAYOUT_TOGGLES = [
  { name: "groupBySection", labelKey: "groupBySection" },
  { name: "includeAnswerKey", labelKey: "includeAnswerKey" },
  { name: "includeStudentInfo", labelKey: "includeStudentInfo" },
  { name: "showMarksPerQuestion", labelKey: "showMarksPerQuestion" },
  { name: "showPageNumbers", labelKey: "showPageNumbers" },
  { name: "shuffleQuestions", labelKey: "shuffleQuestions" },
  { name: "shuffleOptions", labelKey: "shuffleOptions" },
];

const FormattingOptions = ({ form, onChange, onSetField, language = "en" }) => {
  const t = (key) => getTranslation(language, key);

  const handleToggle = (name, checked) => {
    if (onSetField) {
      onSetField(name, checked);
    } else if (onChange) {
      onChange({ target: { name, type: "checkbox", checked, value: checked } });
    }
  };

  return (
    <div className="bg-card border border-border p-4 sm:p-5 rounded-2xl shadow-sm space-y-5">
      <div>
        <h3 className="text-base sm:text-lg font-bold flex items-center gap-2.5 mb-4 text-foreground">
          <div className="bg-gradient-to-br from-indigo-500 to-violet-600 text-white p-2 rounded-xl shadow-sm">
            <FaWrench className="text-sm sm:text-base" />
          </div>
          {t("formattingTitle")}
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {/* Page Size */}
          <div>
            <Label htmlFor="pageSize" className="text-xs sm:text-sm font-semibold mb-2">
              {t("pageSize")}
            </Label>
            <Select
              id="pageSize"
              name="pageSize"
              value={form.pageSize}
              onChange={onChange}
            >
              <option value="A4">A4</option>
              <option value="A5">A5</option>
              <option value="LETTER">Letter</option>
            </Select>
          </div>

          {/* Header Font Size */}
          <div>
            <Label htmlFor="headerFontSize" className="text-xs sm:text-sm font-semibold mb-2">
              {t("headerSize")} (pt)
            </Label>
            <Input
              id="headerFontSize"
              type="number"
              inputMode="numeric"
              name="headerFontSize"
              hasIcon={false}
              min={10}
              max={40}
              value={form.headerFontSize}
              onChange={onChange}
            />
          </div>

          {/* Question Font Size */}
          <div>
            <Label htmlFor="questionFontSize" className="text-xs sm:text-sm font-semibold mb-2">
              {t("questionSize")} (pt)
            </Label>
            <Input
              id="questionFontSize"
              type="number"
              inputMode="numeric"
              name="questionFontSize"
              hasIcon={false}
              min={8}
              max={24}
              value={form.questionFontSize}
              onChange={onChange}
            />
          </div>

          {/* Option Font Size */}
          <div>
            <Label htmlFor="optionFontSize" className="text-xs sm:text-sm font-semibold mb-2">
              {t("optionSize")} (pt)
            </Label>
            <Input
              id="optionFontSize"
              type="number"
              inputMode="numeric"
              name="optionFontSize"
              hasIcon={false}
              min={8}
              max={24}
              value={form.optionFontSize}
              onChange={onChange}
            />
          </div>
        </div>
      </div>

      {/* Exam Layout & Content Options */}
      <div className="border-t border-border pt-4">
        <h4 className="text-sm sm:text-base font-bold flex items-center gap-2 mb-3 text-foreground">
          <FaSlidersH className="text-indigo-600 dark:text-indigo-400" />
          {t("layoutOptionsTitle")}
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {LAYOUT_TOGGLES.map((item) => {
            const checked = Boolean(form[item.name]);
            return (
              <label
                key={item.name}
                htmlFor={item.name}
                className="flex items-center gap-3 p-2.5 rounded-xl border border-border bg-input/60 hover:bg-surface-elevated cursor-pointer min-h-[44px] transition-colors"
              >
                <input
                  id={item.name}
                  name={item.name}
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => handleToggle(item.name, e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-indigo-600 cursor-pointer flex-shrink-0"
                />
                <span className="text-xs sm:text-sm font-medium text-foreground">
                  {t(item.labelKey)}
                </span>
              </label>
            );
          })}

          {/* Short Answer Writing Lines */}
          <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-border bg-input/60 min-h-[44px]">
            <Label htmlFor="shortAnswerLines" className="text-xs sm:text-sm font-medium mb-0">
              {t("shortAnswerLines")}
            </Label>
            <Input
              id="shortAnswerLines"
              type="number"
              inputMode="numeric"
              name="shortAnswerLines"
              hasIcon={false}
              min={0}
              max={8}
              value={form.shortAnswerLines ?? 2}
              onChange={onChange}
              className="w-20 py-2 min-h-11 text-center"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default FormattingOptions;