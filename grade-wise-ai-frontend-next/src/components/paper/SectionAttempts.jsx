import PaperSelectField from "./PaperSelectField.jsx";

/** Lets students leave out some questions of a section, as in "Attempt any 5 of 8". Those about a passage are all answered. */
export default function SectionAttempts({ facts, onChange, t }) {
  const sections = facts.sections.filter(({ type, count }) => type !== null && count > 1);
  if (sections.length === 0) return null;

  const change = (type, value) => {
    const others = Object.fromEntries(Object.entries(facts.attempts).filter(([name]) => name !== type));
    onChange(value ? { ...others, [type]: value } : others);
  };

  return (
    <fieldset className="border-t border-border pt-4">
      <legend className="float-start text-sm font-semibold text-foreground">{t("attemptTitle")}</legend>
      <p className="clear-both mb-3 text-xs text-muted-foreground">{t("attemptHint")}</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {sections.map(({ type, count, isEven }) => (
          <PaperSelectField
            key={type}
            id={`attempt-${type}`}
            label={t(`type_${type}`)}
            value={facts.attempts[type] ?? 0}
            disabled={!isEven}
            hint={isEven ? "" : t("attemptUneven")}
            onChange={(event) => change(type, Number(event.target.value))}
            options={[
              [0, t("attemptAll").replace("{total}", count)],
              ...Array.from({ length: count - 1 }, (_, index) => {
                const attempt = count - 1 - index;
                return [attempt, t("attemptAny").replace("{count}", attempt).replace("{total}", count)];
              }),
            ]}
          />
        ))}
      </div>
    </fieldset>
  );
}
