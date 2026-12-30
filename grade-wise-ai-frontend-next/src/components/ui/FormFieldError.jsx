"use client";

import { FaExclamationTriangle } from "react-icons/fa";
import { cn } from "@/lib/cn.js";

const TONE_CLASS = {
  error: "text-red-700 dark:text-red-400",
  warning: "text-amber-700 dark:text-amber-400",
};

export default function FormFieldError({
  id,
  message,
  tone = "error",
  className = "",
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className={cn(
        "mt-1.5 flex items-center gap-1.5 text-xs font-medium",
        TONE_CLASS[tone] || TONE_CLASS.error,
        className
      )}
    >
      <FaExclamationTriangle className="shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}
