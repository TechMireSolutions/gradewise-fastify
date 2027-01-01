import { useState } from "react";
import { FaClock } from "react-icons/fa";
import { FormDialog } from "@/components/ui/index.js";
import { saveSiteSettingsAPI } from "@/features/admin/api.js";
import { getLimitsSchema } from "@/schemas/siteSettingsSchemas.js";
import { inWords } from "@/utils/inWords.js";
import SettingsCard from "./SettingsCard.jsx";

/** `[name, label, unit]` */
const LIMITS = [
  ["invitationsPerDay", "Invitation emails a day", null],
  ["newStudentsPerDay", "New students a day, per person", null],
  ["sessionHours", "Sign-in lasts", "hour"],
  ["rememberDays", "One-click sign-in lasts", "day"],
  ["temporaryPasswordDays", "Temporary passwords work for", "day"],
  ["invitationDays", "Invitation links work for", "day"],
  ["resetLinkHours", "Password reset links work for", "hour"],
];

export default function LimitsCard({ limits: { values, bounds, isSaved }, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const save = async (entered) => {
    await saveSiteSettingsAPI("limits", Object.fromEntries(LIMITS.map(([name]) => [name, Number(entered[name])])));
    setIsOpen(false);
    await onChange("Limits and times saved.");
  };

  return (
    <SettingsCard
      group="limits"
      title="Limits and times"
      icon={FaClock}
      description="New times count for new sign-ins, links and passwords. Those already given keep their time."
      rows={LIMITS.map(([name, label, unit]) => [label, unit ? inWords(values[name], unit) : values[name].toLocaleString("en")])}
      isSaved={isSaved}
      resetWarning="All seven values go back to those of the server. Sign-ins, links and passwords already given keep their time."
      onEdit={() => setIsOpen(true)}
      onChange={onChange}
    >
      {isOpen && (
        <FormDialog
          title="Limits and times"
          subtitle="Gmail sends about 500 emails a day. Leave some for password resets."
          icon={<FaClock aria-hidden="true" />}
          fields={LIMITS.map(([name, label, unit]) => ({
            name,
            label: unit ? `${label} (${unit}s)` : label,
            type: "number",
            inputMode: "numeric",
            ...bounds[name],
            hint: `${bounds[name].min} to ${bounds[name].max.toLocaleString("en")}`,
            isHalf: true,
          }))}
          schema={getLimitsSchema(bounds)}
          initialValues={Object.fromEntries(LIMITS.map(([name]) => [name, String(Math.max(1, Math.round(values[name])))]))}
          submitLabel="Save"
          onSubmit={save}
          onClose={() => setIsOpen(false)}
        />
      )}
    </SettingsCard>
  );
}
