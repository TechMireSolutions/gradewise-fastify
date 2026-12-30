"use client";

import { FiAlertCircle } from "react-icons/fi";

export default function FormFieldError({ id, message }) {
  if (!message) return null;
  return (
    <p
      id={id}
      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400"
    >
      <FiAlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}
