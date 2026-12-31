import { formatDate } from "./formatDate.js";
import { getClassLabel } from "./institutes.js";

export const DEFAULT_FILTERS = {
  search: "",
  status: "not_enrolled",
  source: "",
  registered: "",
  from: "",
  to: "",
  fromAssessmentId: "",
  classId: "",
};

export const STATUS_OPTIONS = [
  { value: "not_enrolled", label: "Not enrolled" },
  { value: "enrolled", label: "Enrolled" },
  { value: "all", label: "Everyone" },
];
export const SOURCE_OPTIONS = [
  { value: "", label: "Anyone" },
  { value: "mine", label: "Registered by me" },
  { value: "self", label: "Signed up themselves" },
  { value: "other", label: "Registered by someone else" },
];
export const REGISTERED_OPTIONS = [
  { value: "", label: "Any time" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "custom", label: "Choose dates" },
];
export const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name_asc", label: "Name A–Z" },
  { value: "name_desc", label: "Name Z–A" },
];

export const getOptionLabel = (options, value) => options.find((option) => option.value === value)?.label ?? "";

/** Midnight in the reader's time zone, `days` after the day of `date`. */
function startOfDay(date, days = 0) {
  const start = date ? new Date(date) : new Date(Number.NaN);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() + days);
  return Number.isNaN(start.getTime()) ? undefined : start.toISOString();
}

const readDate = (value) => (value ? `${value}T00:00` : "");

/** The backend's query for these filters. The last day of a date range is included. */
export function toCandidateParams(filters, today = new Date()) {
  const { registered, from, to } = filters;
  const isCustom = registered === "custom";
  return {
    search: filters.search.trim() || undefined,
    status: filters.status,
    source: filters.source || undefined,
    fromAssessmentId: filters.fromAssessmentId || undefined,
    classId: filters.classId || undefined,
    registeredFrom: isCustom ? startOfDay(readDate(from)) : registered ? startOfDay(today, 1 - Number(registered)) : undefined,
    registeredBefore: isCustom ? startOfDay(readDate(to), 1) : undefined,
  };
}

function describeDates({ registered, from, to }) {
  if (registered !== "custom") return getOptionLabel(REGISTERED_OPTIONS, registered);
  const [first, last] = [from, to].map((value) => value && formatDate(readDate(value)));
  if (first && last) return `${first} – ${last}`;
  return first ? `From ${first}` : last ? `Until ${last}` : "";
}

/**
 * The filters in use, as `{ key, label, reset }`. Applying `reset` turns that filter off.
 * `classes` are those of the assessment's institute.
 */
export function getActiveFilters(filters, assessments = [], classes = []) {
  const { search, status, source, fromAssessmentId, classId } = filters;
  const chosenClass = classes.find(({ id }) => String(id) === classId);
  const assessment = assessments.find(({ id }) => String(id) === fromAssessmentId);
  return [
    { key: "search", label: search.trim() && `“${search.trim()}”`, reset: { search: "" } },
    {
      key: "status",
      label: status !== DEFAULT_FILTERS.status && getOptionLabel(STATUS_OPTIONS, status),
      reset: { status: DEFAULT_FILTERS.status },
    },
    { key: "source", label: source && getOptionLabel(SOURCE_OPTIONS, source), reset: { source: "" } },
    { key: "registered", label: describeDates(filters), reset: { registered: "", from: "", to: "" }, isOn: Boolean(filters.registered) },
    { key: "assessment", label: fromAssessmentId && `In ${assessment?.title ?? "another assessment"}`, reset: { fromAssessmentId: "" } },
    { key: "class", label: classId && (chosenClass ? `Class ${getClassLabel(chosenClass)}` : "One class"), reset: { classId: "" } },
  ]
    .filter(({ label, isOn = true }) => label && isOn)
    .map(({ key, label, reset }) => ({ key, label, reset }));
}
