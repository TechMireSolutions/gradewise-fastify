import { useState } from "react";
import { FaFilter, FaTimes, FaUserPlus } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { chip } from "@/lib/ui.js";
import { Button, Input, Label, SearchField, Select } from "@/components/ui/index.js";
import { getClassLabel } from "@/utils/institutes.js";
import { REGISTERED_OPTIONS, SORT_OPTIONS, SOURCE_OPTIONS, STATUS_OPTIONS } from "@/utils/studentFilters.js";

function FilterSelect({ id, label, options, value, onChange }) {
  return (
    <div className="min-w-0">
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

function DateField({ id, label, ...props }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="date" hasIcon={false} {...props} />
    </div>
  );
}

/** Search, filters and sorting of a `useStudentPicker` list, with the active filters as chips. */
export default function StudentFilters({ picker }) {
  const { filters, changeFilters, activeFilters, otherAssessments, isForInstitute, classes } = picker;
  // Only on narrow screens, where the filters would push the students out of view.
  const [isOpen, setIsOpen] = useState(false);
  const change = (name) => (value) => changeFilters({ [name]: value });
  const isReversed = Boolean(filters.from && filters.to && filters.from > filters.to);

  return (
    <div className="space-y-4">
      <SearchField
        id="student-search"
        label="Search students by name or email"
        placeholder="Search by name or email..."
        value={picker.searchText}
        onChange={(event) => picker.changeSearch(event.target.value)}
        onClear={() => changeFilters({ search: "" })}
      />

      <Button
        type="button"
        variant="secondary"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls="student-filters"
        className="w-full @md:hidden"
      >
        <FaFilter aria-hidden="true" />
        {isOpen ? "Hide filters and sorting" : "Filters and sorting"}
      </Button>

      <div
        id="student-filters"
        className={cn("grid-cols-1 gap-3 @md:grid @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-5", isOpen ? "grid" : "hidden")}
      >
        <FilterSelect id="filter-status" label="Enrollment" options={STATUS_OPTIONS} value={filters.status} onChange={change("status")} />
        {isForInstitute ? (
          <FilterSelect
            id="filter-class"
            label="Class"
            options={[
              { value: "", label: classes.length > 0 ? "All classes" : "No classes yet" },
              ...classes.map((item) => ({ value: String(item.id), label: getClassLabel(item) })),
            ]}
            value={filters.classId}
            onChange={change("classId")}
          />
        ) : (
          <FilterSelect id="filter-source" label="How they joined" options={SOURCE_OPTIONS} value={filters.source} onChange={change("source")} />
        )}
        <FilterSelect id="filter-registered" label="Registered" options={REGISTERED_OPTIONS} value={filters.registered} onChange={change("registered")} />
        <FilterSelect
          id="filter-assessment"
          label="Past assessment"
          options={[
            { value: "", label: otherAssessments.length > 0 ? "Any or none" : "No other assessments" },
            ...otherAssessments.map(({ id, title }) => ({ value: String(id), label: title })),
          ]}
          value={filters.fromAssessmentId}
          onChange={change("fromAssessmentId")}
        />
        <FilterSelect id="student-sort" label="Sort by" options={SORT_OPTIONS} value={picker.sort} onChange={picker.changeSort} />
      </div>

      {filters.registered === "custom" && (
        <div className={cn("@md:block", !isOpen && "hidden")}>
          <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @3xl:max-w-xl">
            <DateField id="filter-from" label="From" value={filters.from} max={filters.to || undefined} onChange={(event) => changeFilters({ from: event.target.value })} />
            <DateField id="filter-to" label="To" value={filters.to} min={filters.from || undefined} onChange={(event) => changeFilters({ to: event.target.value })} />
          </div>
          {isReversed && (
            <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
              The first date is after the last one, so no student can match.
            </p>
          )}
        </div>
      )}

      {filters.classId && (
        <Button type="button" onClick={picker.enrollClass} loading={picker.busy === "enrollClass"} disabled={picker.busy !== null}>
          {picker.busy !== "enrollClass" && <FaUserPlus aria-hidden="true" />}
          Enroll whole class
        </Button>
      )}

      {activeFilters.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {activeFilters.map(({ key, label, reset }) => (
            <li key={key} className="max-w-full">
              <button type="button" onClick={() => changeFilters(reset)} className={cn(chip, "max-w-full")} aria-label={`Remove filter: ${label}`}>
                <span className="truncate">{label}</span>
                <FaTimes className="shrink-0 text-[10px]" aria-hidden="true" />
              </button>
            </li>
          ))}
          <li>
            <Button type="button" size="sm" variant="secondary" onClick={picker.clearFilters}>
              Clear filters
            </Button>
          </li>
        </ul>
      )}
    </div>
  );
}
