import { useState } from "react";
import { FormDialog } from "@/components/ui/index.js";
import { saveSiteSettingsAPI } from "@/features/admin/api.js";
import { inWords } from "@/utils/inWords.js";
import { NUMBER_CARDS } from "./numberCards.js";
import SettingsCard from "./SettingsCard.jsx";

const inFull = (value, unit) => {
  if (unit === "percent") return `${value}%`;
  return unit ? inWords(value, unit) : value.toLocaleString("en");
};

/** A group of numbers, described in `numberCards.js`. */
export default function NumbersCard({ group, settings: { values, bounds, isSaved }, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const { title, icon: Icon, description, advice, resetWarning, fields, getSchema } = NUMBER_CARDS[group];
  const save = async (entered) => {
    await saveSiteSettingsAPI(group, Object.fromEntries(fields.map(([name]) => [name, Number(entered[name])])));
    setIsOpen(false);
    await onChange(`${title} saved.`);
  };
  /** The server's own value can be one that the form does not take, such as a session of 15 minutes. */
  const toText = (name) => String(bounds[name].decimals ? values[name] : Math.max(bounds[name].min, Math.round(values[name])));

  return (
    <SettingsCard
      group={group}
      title={title}
      icon={Icon}
      description={description}
      rows={fields.map(([name, label, unit]) => [label, inFull(values[name], unit)])}
      isSaved={isSaved}
      resetWarning={resetWarning}
      onEdit={() => setIsOpen(true)}
      onChange={onChange}
    >
      {isOpen && (
        <FormDialog
          title={title}
          subtitle={advice}
          icon={<Icon aria-hidden="true" />}
          fields={fields.map(([name, label, unit]) => {
            const { min, max, decimals } = bounds[name];
            return {
              name,
              label: unit ? `${label} (${unit === "percent" ? "%" : `${unit}s`})` : label,
              type: "number",
              inputMode: decimals ? "decimal" : "numeric",
              step: decimals ? "any" : 1,
              min,
              max,
              hint: `${min} to ${max.toLocaleString("en")}`,
              isHalf: true,
            };
          })}
          schema={getSchema(bounds)}
          initialValues={Object.fromEntries(fields.map(([name]) => [name, toText(name)]))}
          submitLabel="Save"
          onSubmit={save}
          onClose={() => setIsOpen(false)}
        />
      )}
    </SettingsCard>
  );
}
