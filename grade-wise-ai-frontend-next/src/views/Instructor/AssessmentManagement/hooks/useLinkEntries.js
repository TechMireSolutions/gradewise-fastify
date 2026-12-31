import { useState } from "react";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { makeLinkEntry } from "../utils/assessmentFormValues.js";
import { focusField } from "../utils/focusField.js";

/** The source links of the assessment form. There is always at least one row to type in. */
export default function useLinkEntries() {
  const [linkEntries, setLinkEntries] = useState(() => [makeLinkEntry()]);

  const changeLink = (index, url) =>
    setLinkEntries((prev) => prev.map((entry, i) => (i === index ? { ...entry, url } : entry)));

  const addLink = () => {
    if (linkEntries.length >= ASSESSMENT_LIMITS.MAX_LINKS) return;
    setLinkEntries((prev) => [...prev, makeLinkEntry()]);
    focusField(`external-link-${linkEntries.length}`);
  };

  const removeLink = (index) => {
    setLinkEntries((prev) => (prev.length <= 1 ? [makeLinkEntry()] : prev.filter((_, i) => i !== index)));
    focusField(`external-link-${Math.max(0, Math.min(index, linkEntries.length - 2))}`);
  };

  return { linkEntries, setLinkEntries, changeLink, addLink, removeLink };
}
