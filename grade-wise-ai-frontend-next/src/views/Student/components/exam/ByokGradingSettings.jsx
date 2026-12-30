"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { FaKey } from "react-icons/fa";
import { Button, FormFieldError, Label, PasswordInput } from "@/components/ui";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import GeminiApiKeyGuide from "@/components/assessments/GeminiApiKeyGuide.jsx";
import { STUDENT_GEMINI_KEY_STATUS_QUERY_KEY } from "@/hooks/useByokPolicy.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import {
  deleteStudentGeminiKeyApi,
  saveStudentGeminiKeyApi,
  testGeminiKeyApi,
} from "@/features/student-assessment/api.js";
import { GEMINI_MODEL, validateByok } from "@/utils/gradingProviders.js";

export default function ByokGradingSettings({
  value,
  onChange,
  error = null,
  mode = "optional",
  hasSavedKey = false,
  onSavedKeyCleared,
}) {
  const queryClient = useQueryClient();
  const [saveForNextTime, setSaveForNextTime] = useState(false);
  const apiKey = value?.apiKey ?? "";
  const required = mode === "required";

  const refreshSavedStatus = () =>
    queryClient.invalidateQueries({ queryKey: STUDENT_GEMINI_KEY_STATUS_QUERY_KEY });

  const testMutation = useMutation({
    mutationFn: ({ key, model }) => testGeminiKeyApi(key, model),
  });
  const saveMutation = useMutation({
    mutationFn: (key) => saveStudentGeminiKeyApi(key),
    onSuccess: async () => {
      await refreshSavedStatus();
      toast.success("Gemini API key saved for future assessments.");
      setSaveForNextTime(false);
      onSavedKeyCleared?.();
    },
    onError: (err) => toast.error(err?.message || "Could not save the Gemini API key."),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteStudentGeminiKeyApi(),
    onSuccess: async () => {
      await refreshSavedStatus();
      toast.success("Saved Gemini API key removed.");
    },
    onError: (err) => toast.error(err?.message || "Could not remove the saved Gemini API key."),
  });

  const testResult = testMutation.data?.data?.data;
  const testError =
    testResult?.success === false
      ? testResult.error
      : testMutation.isError
        ? testMutation.error?.message || "Could not verify the Gemini API key."
        : null;
  const keyError = error || validateByok({ ...value, apiKey });

  const handleKeyChange = (event) => {
    testMutation.reset();
    onChange({ ...value, apiKey: event.target.value });
  };

  const handleTestKey = () => {
    if (!apiKey.trim() || keyError) return;
    testMutation.mutate({ key: apiKey.trim(), model: GEMINI_MODEL });
  };

  const handleSaveKey = () => {
    if (!apiKey.trim() || keyError || !saveForNextTime) return;
    saveMutation.mutate(apiKey.trim());
  };

  if (!mode || mode === "disabled") return null;

  return (
    <details className="rounded-xl border border-border bg-input text-start">
      <summary
        className={cn(
          "cursor-pointer px-4 py-3 min-h-11 flex items-center text-sm font-semibold text-foreground rounded-xl",
          focusRing
        )}
      >
        Gemini API key for grading ({required ? "required" : "optional"})
      </summary>

      <div className="space-y-3 border-t border-border px-4 pb-4 pt-3">
        <p id="byok-help" className="text-xs text-muted-foreground text-pretty">
          {required
            ? "Super Admin requires you to use your own Gemini API key for grading this assessment."
            : "Optional. Leave it empty to use the platform's configured grader."}{" "}
          Save it encrypted on your account to reuse it in future assessments; a saved key is never
          sent back to the browser.
        </p>

        {hasSavedKey && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-elevated px-3 py-2">
            <StatusBadge variant="success">Saved key ready</StatusBadge>
            <span className="text-xs text-muted-foreground">
              Used automatically for grading unless you enter a different key below.
            </span>
            <Button
              type="button"
              variant="danger"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              className="px-3 py-2 text-xs min-h-11"
            >
              {deleteMutation.isPending ? "Removing…" : "Remove saved key"}
            </Button>
          </div>
        )}

        <div>
          <Label htmlFor="byok-api-key">
            Gemini API key {required && !hasSavedKey ? "(required)" : "(optional)"}
          </Label>
          <PasswordInput
            id="byok-api-key"
            name="byok-api-key"
            value={apiKey}
            onChange={handleKeyChange}
            placeholder={hasSavedKey ? "Enter a new key to replace the saved one" : "Paste your Gemini API key"}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            leftIcon={FaKey}
            error={Boolean(keyError)}
            aria-describedby="byok-help"
            aria-errormessage={keyError ? "byok-error" : undefined}
          />
          <FormFieldError id="byok-error" message={keyError} />
          <p className="mt-1.5 text-xs text-muted-foreground">
            Model: <span className="font-mono">{GEMINI_MODEL}</span>
          </p>

          <label
            htmlFor="byok-save-for-next-time"
            className="mt-2 flex items-center gap-2.5 rounded-lg border border-border bg-input/60 px-3 py-2 cursor-pointer min-h-[44px]"
          >
            <input
              id="byok-save-for-next-time"
              name="byok-save-for-next-time"
              type="checkbox"
              checked={saveForNextTime}
              onChange={(e) => setSaveForNextTime(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-indigo-600 cursor-pointer flex-shrink-0"
            />
            <span className="text-xs font-medium text-foreground">
              Save key for next time (stored encrypted)
            </span>
          </label>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleTestKey}
              disabled={!apiKey.trim() || Boolean(keyError) || testMutation.isPending}
              className="px-3 py-2 text-xs min-h-11"
            >
              {testMutation.isPending ? "Verifying…" : "Verify key"}
            </Button>
            {saveForNextTime && (
              <Button
                type="button"
                onClick={handleSaveKey}
                disabled={!apiKey.trim() || Boolean(keyError) || saveMutation.isPending}
                className="px-3 py-2 text-xs min-h-11"
              >
                {saveMutation.isPending ? "Saving…" : "Save key"}
              </Button>
            )}
            {testResult?.success && (
              <>
                <StatusBadge variant="success">Key verified</StatusBadge>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {testResult.latencyMs} ms
                </span>
              </>
            )}
          </div>
          <FormFieldError message={testError} />
        </div>

        <GeminiApiKeyGuide />
      </div>
    </details>
  );
}
