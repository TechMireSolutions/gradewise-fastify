"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FaKey } from "react-icons/fa";
import { Button, FormFieldError, Label, PasswordInput } from "@/components/ui";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import GeminiApiKeyGuide from "@/components/assessments/GeminiApiKeyGuide.jsx";
import { SAVED_GEMINI_KEY } from "@/hooks/useByokPolicy.js";
import { examToast } from "@/utils/examToast.js";
import { getExamTranslation } from "@/utils/translations.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import {
  deleteStudentGeminiKeyApi,
  saveStudentGeminiKeyApi,
  testGeminiKeyApi,
} from "@/features/student-assessment/api.js";
import { GEMINI_MODEL, getKeyTestError, validateByok } from "@/utils/gradingProviders.js";

export default function ByokGradingSettings({
  value,
  onChange,
  error = null,
  mode = "optional",
  hasSavedKey = false,
  onSavedKeyCleared,
  language = "en",
}) {
  const t = (key) => getExamTranslation(language, key);
  const queryClient = useQueryClient();
  const [saveForNextTime, setSaveForNextTime] = useState(false);
  const apiKey = value?.apiKey ?? "";
  const required = mode === "required";

  const refreshSavedStatus = () =>
    queryClient.invalidateQueries({ queryKey: SAVED_GEMINI_KEY.student.queryKey });

  const testMutation = useMutation({
    mutationFn: ({ key, model }) => testGeminiKeyApi(key, model),
  });
  const saveMutation = useMutation({
    mutationFn: (key) => saveStudentGeminiKeyApi(key),
    onSuccess: async () => {
      await refreshSavedStatus();
      examToast("success", language, "keySaved");
      setSaveForNextTime(false);
      onSavedKeyCleared?.();
    },
    onError: () => examToast("error", language, "keySaveFailed"),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteStudentGeminiKeyApi(),
    onSuccess: async () => {
      await refreshSavedStatus();
      examToast("success", language, "keyRemoved");
    },
    onError: () => examToast("error", language, "keyRemoveFailed"),
  });

  const testResult = testMutation.data?.data?.data;
  const testError = getKeyTestError(testMutation, t("keyVerifyFailed"));
  const keyError = error || validateByok({ ...value, apiKey }, language);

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
        {t("keyHeading")} ({t(required ? "required" : "optional")})
      </summary>

      <div className="space-y-3 border-t border-border px-4 pb-4 pt-3">
        <p id="byok-help" className="text-xs text-muted-foreground text-pretty">
          {t(required ? "keyHelpRequired" : "keyHelpOptional")} {t("keyHelpSave")}
        </p>

        {hasSavedKey && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-elevated px-3 py-2">
            <StatusBadge variant="success">{t("keySavedReady")}</StatusBadge>
            <span className="text-xs text-muted-foreground">
              {t("keySavedNote")}
            </span>
            <Button
              type="button"
              variant="danger"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              size="sm"
            >
              {t(deleteMutation.isPending ? "keyRemoving" : "keyRemove")}
            </Button>
          </div>
        )}

        <div>
          <Label htmlFor="byok-api-key">
            {t("keyLabel")} ({t(required && !hasSavedKey ? "required" : "optional")})
          </Label>
          <PasswordInput
            id="byok-api-key"
            name="byok-api-key"
            value={apiKey}
            onChange={handleKeyChange}
            placeholder={t(hasSavedKey ? "keyReplacePlaceholder" : "keyPlaceholder")}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            leftIcon={FaKey}
            showLabel={t("showKey")}
            hideLabel={t("hideKey")}
            error={Boolean(keyError)}
            aria-describedby="byok-help"
            aria-errormessage={keyError ? "byok-error" : undefined}
          />
          <FormFieldError id="byok-error" message={keyError} />
          <p className="mt-1.5 text-xs text-muted-foreground">
            {t("keyModel")}: <span className="font-mono" dir="ltr">{GEMINI_MODEL}</span>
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
              {t("keySaveNextTime")}
            </span>
          </label>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleTestKey}
              disabled={!apiKey.trim() || Boolean(keyError) || testMutation.isPending}
              size="sm"
            >
              {t(testMutation.isPending ? "keyVerifying" : "keyVerify")}
            </Button>
            {saveForNextTime && (
              <Button
                type="button"
                onClick={handleSaveKey}
                disabled={!apiKey.trim() || Boolean(keyError) || saveMutation.isPending}
                size="sm"
              >
                {t(saveMutation.isPending ? "keySaving" : "keySave")}
              </Button>
            )}
            {testResult?.success && (
              <StatusBadge variant="success">{t("keyVerified")}</StatusBadge>
            )}
          </div>
          <FormFieldError message={testError} />
        </div>

        <GeminiApiKeyGuide language={language} />
      </div>
    </details>
  );
}
