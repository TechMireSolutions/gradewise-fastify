import { Select } from "@/components/ui/index.js";

/** Chooses whose exams to show. Only useful when `filter` has several sources. */
export default function SourceFilter({ id, filter }) {
  const { sources, source, setSource } = filter;
  return (
    <div className="w-full sm:w-64">
      <label htmlFor={id} className="sr-only">
        Show exams of
      </label>
      <Select id={id} value={source} onChange={(event) => setSource(event.target.value)}>
        <option value="">All institutes and teachers</option>
        {sources.map(({ key, label }) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </Select>
    </div>
  );
}
