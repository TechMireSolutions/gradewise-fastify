"use client";

import { useEffect, useRef, useState } from "react";
import { crossedTimeMark, EXAM_TIME_MARKS, QUESTION_TIME_MARKS } from "@/utils/examSession.js";
import { getExamTranslation } from "@/utils/translations.js";

/** Tells screen reader users when time runs low. The visible timers stay silent. */
export default function ExamTimerAnnouncer({ timeRemaining, questionTimeLeft, language }) {
  const [message, setMessage] = useState("");
  const previous = useRef({ timeRemaining, questionTimeLeft });

  useEffect(() => {
    const before = previous.current;
    previous.current = { timeRemaining, questionTimeLeft };

    const examMark = crossedTimeMark(before.timeRemaining, timeRemaining, EXAM_TIME_MARKS);
    const questionMark = crossedTimeMark(before.questionTimeLeft, questionTimeLeft, QUESTION_TIME_MARKS);
    if (examMark) setMessage(getExamTranslation(language, `timeLeft${examMark}`));
    else if (questionMark) setMessage(getExamTranslation(language, `questionTimeLeft${questionMark}`));
  }, [timeRemaining, questionTimeLeft, language]);

  return (
    <p className="sr-only" role="status" aria-live="polite">
      {message}
    </p>
  );
}
