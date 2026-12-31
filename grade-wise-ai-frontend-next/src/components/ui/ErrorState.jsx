import { FaExclamationTriangle } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import Button from "./Button.jsx";

/** Shown in place of content that failed to load. Without `onRetry` there is no button. */
export default function ErrorState({
  title = "Could not load this",
  message = "Please check your connection and try again.",
  onRetry,
  retrying = false,
  className,
}) {
  return (
    <div
      role="alert"
      className={cn(card, "p-6 sm:p-10 text-center flex flex-col items-center justify-center", className)}
    >
      <FaExclamationTriangle className="text-3xl text-red-700 dark:text-red-400 mb-4" aria-hidden="true" />
      <h2 className="text-lg font-semibold text-foreground mb-1 text-balance">{title}</h2>
      <p className="text-sm text-muted-foreground max-w-sm text-pretty">{message}</p>
      {onRetry && (
        <Button type="button" variant="secondary" onClick={onRetry} loading={retrying} className="mt-6">
          Try again
        </Button>
      )}
    </div>
  );
}
