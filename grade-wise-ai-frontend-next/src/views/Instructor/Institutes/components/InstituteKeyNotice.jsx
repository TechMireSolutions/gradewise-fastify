import Link from "next/link";
import { FaExclamationTriangle } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { btnSm, statusTone } from "@/lib/ui.js";
import { getKeyWarning } from "@/utils/institutes.js";

/** Tells an institute's owner and admins that its AI key is missing or fails. Shows nothing otherwise. */
export default function InstituteKeyNotice({ institute, showName = false, className }) {
  const warning = getKeyWarning(institute);
  if (!warning) return null;
  return (
    <div
      role="status"
      className={cn("flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm", statusTone[warning.tone], className)}
    >
      <p className="flex min-w-0 flex-1 basis-64 items-start gap-2.5 text-pretty">
        <FaExclamationTriangle className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          {showName && <strong className="font-semibold">{institute.name}: </strong>}
          {warning.text}
        </span>
      </p>
      {institute.isOwner && (
        <Link href={`/instructor/institutes/${institute.id}?tab=settings`} className={btnSm.secondary}>
          Open AI key
        </Link>
      )}
    </div>
  );
}
