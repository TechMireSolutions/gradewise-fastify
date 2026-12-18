"use client";

import { useMutation } from "@tanstack/react-query";
import { FaKey } from "react-icons/fa";
import { Button, Label, PasswordInput } from "@/components/ui";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import GeminiApiKeyGuide from "@/components/assessments/GeminiApiKeyGuide.jsx";
import { testGeminiKeyApi } from "@/features/student-assessment/api.js";
import { GEMINI_MODEL } from "@/utils/gradingProviders.js";

export default function ByokGradingSettings({
  value,
  onChange,
  error = null,
  mode = "optional",
}) {
  const apiKey = value?.apiKey ?? "";
  const required = mode === "required";
  const testMutation = useMutation({
    mutationFn: ({ key, model }) => testGeminiKeyApi(key, model),
  });
  const testResult = testMutation.data?.data?.data;
  const testError =
    testResult?.success === false
      ? testResult.error
      : testMutation.isError
        ? testMutation.error?.message || "Could not verify the Gemini API key."
        : null;

  const handleKeyChange = (event) => {
    testMutation.reset();
    onChange({ ...value, apiKey: event.target.value });
  };

  const handleTestKey = () => {
    if (!apiKey.trim()) return;
    testMutation.mutate({ key: apiKey.trim(), model: GEMINI_MODEL });
  };

  if (!mode || mode === "disabled") return null;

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
            onChange={handleKeyChange}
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

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleTestKey}
              disabled={!apiKey.trim() || testMutation.isPending}
              className="px-3 py-2 text-xs min-h-11"
            >
              {testMutation.isPending ? "Verifying…" : "Verify key"}
            </Button>
            {testResult?.success && (
              <>
                <StatusBadge variant="success">Key verified</StatusBadge>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {testResult.latencyMs} ms
                </span>
              </>
            )}
          </div>
          {testError && (
            <p role="alert" className="mt-1.5 text-xs text-red-700 dark:text-red-400">
              {testError}
            </p>
          )}
        </div>

        <GeminiApiKeyGuide />
      </div>
    </details>
  );
}
