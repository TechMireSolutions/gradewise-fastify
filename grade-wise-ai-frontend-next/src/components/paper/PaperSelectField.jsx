import { Label, Select } from "@/components/ui";

/** A labeled list of choices. `options` is `[[value, text]]`. */
export default function PaperSelectField({ id, label, hint, options, ...props }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Select id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </Select>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
