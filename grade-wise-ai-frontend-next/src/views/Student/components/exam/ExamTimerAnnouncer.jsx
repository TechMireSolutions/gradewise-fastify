"use client";

import { useEffect, useRef, useState } from "react";
import { crossedTimeMark, EXAM_TIME_MARKS, VISIBLE_TIME_MARKS } from "@/utils/examSession.js";
import { examToast } from "@/utils/examToast.js";
import { getExamTranslation } from "@/utils/translations.js";

/** Tells screen readers that the exam began, and every student when time runs low. The visible timer stays silent for screen readers. */
export default function ExamTimerAnnouncer({ timeRemaining, language }) {
  const [message, setMessage] = useState("");
  const previous = useRef(timeRemaining);

  // Everyone else sees the first question. A moment later, because a region that arrives with its text is not read out.
  useEffect(() => {
    const timer = setTimeout(() => setMessage(getExamTranslation(language, "examStarted")), 500);
    return () => clearTimeout(timer);
  }, [language]);

  useEffect(() => {
    const before = previous.current;
    previous.current = timeRemaining;

    const mark = crossedTimeMark(before, timeRemaining, EXAM_TIME_MARKS);
    if (!mark) return;
    // Screen readers read toasts too, so a mark never gets both.
    if (VISIBLE_TIME_MARKS.includes(mark)) examToast("notice", language, `timeLeft${mark}`);
    else setMessage(getExamTranslation(language, `timeLeft${mark}`));
  }, [timeRemaining, language]);

  return (
    <p className="sr-only" role="status" aria-live="polite">
      {message}
    </p>
  );
}
