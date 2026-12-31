import { useEffect, useState } from "react";
import { toDateInputValue } from "@/utils/formatDate.js";
import {
  DEFAULT_SETTINGS,
  getPaperFacts,
  getSettingsErrors,
  readSavedSettings,
  resolveSettings,
  restoreSettings,
  saveSettings,
} from "../paperSettings.js";

/** The paper's details and layout. Marks and duration follow the questions until they are typed. */
export default function usePaperSettings({ assessment, assessmentTitle, questions, language }) {
  const getNewSettings = () => ({
    ...DEFAULT_SETTINGS,
    ...readSavedSettings(),
    subjectName: assessmentTitle || assessment?.title || "",
    paperDate: toDateInputValue(),
  });
  const [saved, setSaved] = useState(getNewSettings);
  const [errors, setErrors] = useState({});
  const [checkCount, setCheckCount] = useState(0);

  const getFacts = (list) => getPaperFacts(assessment, list, language, saved.sectionAttempts);
  const facts = getFacts(questions);
  const settings = resolveSettings(saved, facts);
  const missing = getSettingsErrors(settings);

  const setField = (name, value) => {
    const next = { ...saved, [name]: value };
    setSaved(next);
    saveSettings(next);
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([field]) => field !== name)));
  };

  // Runs after the form is on screen, which may only happen as the errors appear.
  const [firstError] = Object.keys(errors);
  useEffect(() => {
    if (checkCount > 0 && firstError) document.getElementById(firstError)?.focus();
    // Only a new check moves the focus, not a change of the errors while typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkCount]);

  /** Shows what is missing, focuses the first such field, and says whether all is filled in. */
  const validate = () => {
    setErrors(missing);
    setCheckCount((count) => count + 1);
    return Object.keys(missing).length === 0;
  };

  return {
    settings,
    /** What was chosen, before the choices are applied together. This is what is saved. */
    chosen: saved,
    /** Shows the settings of a saved paper, or those for a new one. */
    restore: (settingsFromServer) => {
      setErrors({});
      setSaved(settingsFromServer ? restoreSettings(settingsFromServer) : getNewSettings());
    },
    missing,
    /** The settings for questions that were loaded after this render. */
    getSettings: (loaded) => resolveSettings(saved, getFacts(loaded)),
    facts,
    errors,
    setField,
    validate,
    isAutomatic: { totalMarks: saved.totalMarks === null, paperDuration: saved.paperDuration === null },
  };
}
