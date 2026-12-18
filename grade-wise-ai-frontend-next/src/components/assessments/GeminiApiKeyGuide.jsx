import { FaExternalLinkAlt } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { GEMINI_API_KEY_URL } from "@/utils/gradingProviders.js";

export default function GeminiApiKeyGuide({ className = "" }) {
  return (
    <details className={cn("rounded-xl border border-border bg-input p-3 text-start", className)}>
      <summary className="cursor-pointer text-xs font-semibold text-foreground">
        How to get a Gemini API key
      </summary>

      <ol className="mt-3 list-decimal space-y-2 ps-5 text-xs text-secondary-foreground">
        <li>
          Open{" "}
          <a
            href={GEMINI_API_KEY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            Google AI Studio
            <FaExternalLinkAlt className="h-2.5 w-2.5" aria-hidden="true" />
          </a>{" "}
          and sign in with your Google account.
        </li>
        <li>Choose or create a Google Cloud project if Google AI Studio asks for one.</li>
        <li>
          Click <strong className="text-foreground">Create API key</strong>, then copy the generated
          key. Gemini keys usually start with <code>AIza</code> or <code>AQ.</code>.
        </li>
        <li>
          Paste the key into the field above. It is used only for your AI request and is never shown
          again.
        </li>
      </ol>

      <p className="mt-2 text-xs text-muted-foreground text-pretty">
        Keep your key private. You can revoke it at any time in Google AI Studio. Gemini API usage
        may be subject to Google&apos;s free-tier limits and rate limits.
      </p>
    </details>
  );
}
