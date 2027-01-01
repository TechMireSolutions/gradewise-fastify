import { createElement } from "react";
import toast from "react-hot-toast";
import { getExamTranslation, getTextDirection } from "./translations.js";

// Shown above the bottom buttons: at the top it would cover the timers on a phone.
const PLACEMENT = { position: "bottom-center", style: { marginBottom: "4.5rem" } };

// Time warnings stay longer than other toasts: a student who is writing looks up late.
const NOTICE = { ...PLACEMENT, duration: 8000 };

/** Toast in the exam's language. `kind` is "success", "error" or "notice". */
export function examToast(kind, language, key, values) {
  const content = createElement("span", getTextDirection(language), getExamTranslation(language, key, values));
  return kind === "notice" ? toast(content, NOTICE) : toast[kind](content, PLACEMENT);
}
