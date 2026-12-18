"use client";

import { FaKey } from "react-icons/fa";
import { Label, PasswordInput } from "@/components/ui";
import GeminiApiKeyGuide from "@/components/assessments/GeminiApiKeyGuide.jsx";
import { GEMINI_MODEL } from "@/utils/gradingProviders.js";

export default function ByokGradingSettings({
  value,
  onChange,
  error = null,
  mode = "optional",
}) {
  if (!mode || mode === "disabled") return null;

  const apiKey = value?.apiKey ?? "";
  const required = mode === "required";

  return (
    <details className="rounded-xl border border-border bg-input text-start">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-foreground">
        Gemini API key for grading ({required ? "required" : "optional"})
      </summary>

      <div className="space-y-3 border-t border-border px-4 pb-4 pt-3">
        <p id="byok-help" className="text-xs text-muted-foreground text-pretty">
          {required
            ? "Super Admin requires you to use your own Gemini API key for grading this assessment."
            : "Optional. Leave it empty to use the platform's configured grader."}{" "}
          Your key is used only for grading this submission, is never stored or shown again, and is
          sent only when you submit.
        </p>

        <div>
          <Label htmlFor="byok-api-key">
            Gemini API key {required ? "(required)" : "(optional)"}
          </Label>
          <PasswordInput
            id="byok-api-key"
            name="byok-api-key"
            value={apiKey}
            onChange={(event) => onChange({ ...value, apiKey: event.target.value })}
            placeholder="Paste your Gemini API key"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            leftIcon={FaKey}
            error={Boolean(error)}
            aria-describedby="byok-help"
            aria-errormessage={error ? "byok-error" : undefined}
          />
          {error && (
            <p id="byok-error" role="alert" className="mt-1.5 text-xs text-red-700 dark:text-red-400">
              {error}
            </p>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground">
            Model: <span className="font-mono">{GEMINI_MODEL}</span>
          </p>
        </div>

        <GeminiApiKeyGuide />
      </div>
    </details>
  );
}
