import { toDateInputValue } from "../../../../utils/formatDate.js";

/**
 * Opening and closing times in the form. Each is the text "yyyy-mm-ddThh:mm" in the reader's own
 * time zone, with either half empty while it is being filled in, or "" for no limit. No React here.
 */

const pad = (value) => String(value).padStart(2, "0");

export const splitLocalTime = (text) => {
  const [date = "", time = ""] = String(text || "").split("T");
  return { date, time };
};

export const joinLocalTime = ({ date, time }) => (date || time ? `${date}T${time}` : "");

/** The form's text for a time of the API. */
export function toLocalTime(isoTime) {
  const moment = new Date(isoTime ?? "");
  if (Number.isNaN(moment.getTime())) return "";
  return `${toDateInputValue(moment)}T${pad(moment.getHours())}:${pad(moment.getMinutes())}`;
}

/** The moment meant by the form's text, or null when it is empty or not complete. */
export function parseLocalTime(text) {
  const { date, time } = splitLocalTime(text);
  const moment = date && time ? new Date(`${date}T${time}`) : null;
  return moment && !Number.isNaN(moment.getTime()) ? moment : null;
}

export const toApiTime = (text) => parseLocalTime(text)?.toISOString() ?? null;

/** Errors by input id. The date's id is the field's name, the time's ends in "-time". */
export function getScheduleErrors({ opensAt, closesAt } = {}) {
  const errors = {};
  for (const [name, text] of Object.entries({ opensAt, closesAt })) {
    const { date, time } = splitLocalTime(text);
    if (time && !date) errors[name] = "Choose a date too, or clear the time.";
    if (date && !time) errors[`${name}-time`] = "Choose a time too, or clear the date.";
  }
  const [opens, closes] = [parseLocalTime(opensAt), parseLocalTime(closesAt)];
  if (opens && closes && closes <= opens) errors.closesAt = "The closing time must come after the opening time.";
  return errors;
}

/** What is allowed but probably not meant, or null. */
export function getScheduleWarning({ opensAt, closesAt }, { totalSeconds, endsAtClose }, now = Date.now()) {
  const [opens, closes] = [parseLocalTime(opensAt), parseLocalTime(closesAt)];
  if (!closes) return null;
  if (closes.getTime() <= now) return "This closing time has passed, so nobody can start the exam.";
  if (opens && endsAtClose && (closes - opens) / 1000 < totalSeconds) {
    return "The exam takes longer than the time between opening and closing, so nobody gets the full time.";
  }
  return null;
}
