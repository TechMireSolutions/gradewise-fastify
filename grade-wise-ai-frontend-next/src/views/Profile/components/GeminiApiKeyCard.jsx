"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { FaKey, FaTrash } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, cardHeader } from "@/lib/ui.js";
import { Button, Label, Modal, PasswordInput } from "@/components/ui";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import GeminiApiKeyGuide from "@/components/assessments/GeminiApiKeyGuide.jsx";
import {
  deleteGeminiKeyApi,
  getGeminiKeyStatusApi,
  saveGeminiKeyApi,
  testSavedGeminiKeyApi,
} from "@/features/auth/api.js";
import { fetchByokPolicyApi } from "@/features/ai-config/api.js";
import { GEMINI_MODEL, validateByok } from "@/utils/gradingProviders.js";

export default function GeminiApiKeyCard() {
  const queryClient = useQueryClient();
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const statusQuery = useQuery({
    queryKey: ["gemini-key-status"],
    queryFn: async () => {
      const response = await getGeminiKeyStatusApi();
      return response.data?.data ?? { hasGeminiApiKey: false };
    },
    staleTime: 30_000,
  });
  const policyQuery = useQuery({
    queryKey: ["byok-policy"],
    queryFn: async () => {
      const response = await fetchByokPolicyApi();
      return response.data?.data ?? null;
    },
    staleTime: 30_000,
  });

  const hasKey = Boolean(statusQuery.data?.hasGeminiApiKey);
  const mode = policyQuery.data?.instructor ?? "optional";
  const isLoading = statusQuery.isLoading || policyQuery.isLoading;

  const saveMutation = useMutation({
    mutationFn: (key) => saveGeminiKeyApi(key),
    onSuccess: (response) => {
      if (!response.data?.success) {
        setError(response.data?.message || "Could not save the Gemini API key.");
        return;
      }
      setApiKey("");
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["gemini-key-status"] });
      toast.success("Gemini API key saved.");
    },
    onError: (err) => {
      const message = err?.message || "Could not save the Gemini API key.";
      setError(message);
      toast.error(message);
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => deleteGeminiKeyApi(),
    onSuccess: (response) => {
      if (!response.data?.success) {
        toast.error(response.data?.message || "Could not remove the Gemini API key.");
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["gemini-key-status"] });
      toast.success("Gemini API key removed.");
      setConfirmRemove(false);
    },
    onError: (err) => {
      toast.error(err?.message || "Could not remove the Gemini API key.");
    },
  });

  const testMutation = useMutation({
    mutationFn: () => testSavedGeminiKeyApi(),
  });
  const testResult = testMutation.data?.data?.data;
  const testError =
    testResult?.success === false
      ? testResult.error
      : testMutation.isError
        ? testMutation.error?.message || "Could not verify the saved Gemini API key."
        : null;

  const handleSave = () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setError("Enter a Gemini API key.");
      return;
    }
    const validationError = validateByok({
      provider: "gemini",
      model: GEMINI_MODEL,
      apiKey: trimmed,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    saveMutation.mutate(trimmed);
  };

  return (
    <div className={cn(card, "shadow-2xl")}>
      <div className={cardHeader}>
        <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
          <FaKey className="text-indigo-500 dark:text-indigo-400" />
          Gemini API key
        </h3>
      </div>

      <div className="p-6 sm:p-8 space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Checking Gemini API key settings…</p>
        ) : mode === "disabled" ? (
          <p className="text-sm text-muted-foreground text-pretty">
            Super Admin has disabled personal Gemini API keys. The platform&apos;s configured
            provider is used for AI generation.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {hasKey ? (
                <StatusBadge variant="success">Key saved</StatusBadge>
              ) : (
                <StatusBadge variant={mode === "required" ? "warning" : "neutral"}>
                  {mode === "required" ? "Key required" : "No key saved"}
                </StatusBadge>
              )}
              {mode === "required" && (
                <span className="text-xs text-muted-foreground">
                  Super Admin requires your own Gemini key for AI generation.
                </span>
              )}
            </div>

            <p className="text-sm text-secondary-foreground text-pretty">
              {hasKey
                ? "A Gemini API key is saved for your account. It is encrypted at rest and never shown again."
                : "Save your own Gemini API key to use it for AI question generation."}{" "}
              Model: <span className="font-mono">{GEMINI_MODEL}</span>.
            </p>

            <div>
              <Label htmlFor="profile-gemini-api-key">
                {hasKey ? "Replace Gemini API key" : "Gemini API key"}
              </Label>
              <PasswordInput
                id="profile-gemini-api-key"
                name="profile-gemini-api-key"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder="Paste your Gemini API key"
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="none"
                leftIcon={FaKey}
                error={Boolean(error)}
                aria-describedby="profile-gemini-key-help"
                aria-errormessage={error ? "profile-gemini-key-error" : undefined}
              />
              {error && (
                <p
                  id="profile-gemini-key-error"
                  role="alert"
                  className="mt-1.5 text-xs text-red-700 dark:text-red-400"
                >
                  {error}
                </p>
              )}
              <p id="profile-gemini-key-help" className="mt-1.5 text-xs text-muted-foreground">
                Your key is encrypted at rest, never returned to the browser, and never logged.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="primary"
                onClick={handleSave}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? "Saving…" : hasKey ? "Replace key" : "Save key"}
              </Button>
              {hasKey && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setConfirmRemove(true)}
                  disabled={removeMutation.isPending}
                  className="gap-2"
                >
                  <FaTrash aria-hidden="true" />
                  Remove key
                </Button>
              )}
              {hasKey && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => testMutation.mutate()}
                  disabled={testMutation.isPending}
                >
                  {testMutation.isPending ? "Testing…" : "Test saved key"}
                </Button>
              )}
            </div>

            {testResult?.success && (
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge variant="success">Key verified</StatusBadge>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {testResult.latencyMs} ms
                </span>
              </div>
            )}
            {testError && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                {testError}
              </p>
            )}

            <GeminiApiKeyGuide />
          </>
        )}
      </div>

      <Modal
        isOpen={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        type="warning"
        title="Remove Gemini API key?"
        message="AI generation will use the platform provider or require a new key, depending on Super Admin policy."
        onConfirm={() => removeMutation.mutateAsync()}
        confirmText="Remove key"
        cancelText="Cancel"
        loading={removeMutation.isPending}
      />
    </div>
  );
}
