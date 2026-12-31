import { Label, Select } from "@/components/ui/index.js";
import { getClassLabel } from "@/utils/institutes.js";

/** Chooses one of the institute's classes. `emptyLabel` is the choice for none. */
export default function ClassSelect({ id, label, classes, emptyLabel, value, onChange }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{emptyLabel}</option>
        {classes.map((item) => (
          <option key={item.id} value={String(item.id)}>
            {getClassLabel(item)}
          </option>
        ))}
      </Select>
    </div>
  );
}
