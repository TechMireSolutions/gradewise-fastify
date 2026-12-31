import { FaExclamationTriangle } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { statusTone } from "@/lib/ui.js";

/** The source links that the AI could not use, each with the reason. */
export default function FailedLinksNotice({ links = [], className }) {
  if (links.length === 0) return null;
  return (
    <div role="status" className={cn("flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs", statusTone.warning, className)}>
      <FaExclamationTriangle className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 space-y-1.5">
        <p className="font-semibold">
          {links.length === 1 ? "This link was not used:" : `These ${links.length} links were not used:`}
        </p>
        <ul className="space-y-1.5">
          {links.map(({ url, message }) => (
            <li key={url} className="text-pretty">
              <span dir="ltr" className="break-all font-mono">
                {url}
              </span>
              <br />
              {message}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
