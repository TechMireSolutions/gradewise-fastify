import { useId } from "react";
import { Label, Select } from "@/components/ui/index.js";
import { PERIODS } from "@/utils/analytics.js";

/** One choice above the figures. `options` are `{ value, label }`. */
export function FilterSelect({ label, value, onChange, options }) {
  const id = useId();
  return (
    <div className="w-full min-w-0 sm:w-56">
      <Label htmlFor={id}>{label}</Label>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

export const PeriodSelect = (props) => <FilterSelect label="Period" options={PERIODS} {...props} />;

export const FilterRow = ({ children }) => <div className="mb-6 flex flex-wrap items-end gap-3">{children}</div>;
