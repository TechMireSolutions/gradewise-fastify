"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { FaKey, FaTrash } from "react-icons/fa";
import { Button, FormFieldError, Label, Modal, PasswordInput, StatusBadge } from "@/components/ui/index.js";
import { GEMINI_MODEL, getKeyTestError, validateByok } from "@/utils/gradingProviders.js";
import GeminiApiKeyGuide from "./GeminiApiKeyGuide.jsx";

/**
 * Saves, replaces, tests and removes a Gemini key that the server keeps. `requests` holds `save(key)`,
 * `remove()` and `test()`. `onChanged` runs after each of them, to load the key's state again.
 */
export default function GeminiKeyForm({ id, hasKey, requests, onChanged, removeMessage }) {
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const testMutation = useMutation({ mutationFn: () => requests.test(), onSettled: onChanged });
  const testResult = testMutation.data?.data?.data;
  const testError = getKeyTestError(testMutation, "Could not verify the saved Gemini API key.");

  const saveMutation = useMutation({
    mutationFn: (key) => requests.save(key),
    onSuccess: () => {
      setApiKey("");
      setError(null);
      // The last test was about the old key.
      testMutation.reset();
      onChanged();
      toast.success("Gemini API key saved.");
    },
    onError: (err) => setError(err?.message || "Could not save the Gemini API key."),
  });

  const removeMutation = useMutation({
    mutationFn: () => requests.remove(),
    onSuccess: () => {
      testMutation.reset();
      onChanged();
      toast.success("Gemini API key removed.");
    },
    onError: (err) => toast.error(err?.message || "Could not remove the Gemini API key."),
  });

  const handleSave = () => {
    const trimmed = apiKey.trim();
    const problem = trimmed ? validateByok({ provider: "gemini", model: GEMINI_MODEL, apiKey: trimmed }) : "Enter a Gemini API key.";
    setError(problem);
    if (!problem) saveMutation.mutate(trimmed);
  };

  return (
    <>
      <div>
        <Label htmlFor={id}>{hasKey ? "Replace Gemini API key" : "Gemini API key"}</Label>
        <PasswordInput
          id={id}
          name={id}
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          placeholder="Paste your Gemini API key"
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="none"
          leftIcon={FaKey}
          error={Boolean(error)}
          aria-describedby={`${id}-help`}
          aria-errormessage={error ? `${id}-error` : undefined}
        />
        <FormFieldError id={`${id}-error`} message={error} />
        <p id={`${id}-help`} className="mt-1.5 text-xs text-muted-foreground">
          The key is encrypted at rest, never returned to the browser, and never logged. Model:{" "}
          <span className="font-mono">{GEMINI_MODEL}</span>.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={handleSave} disabled={saveMutation.isPending}>
          {saveMutation.isPending ? "Saving…" : hasKey ? "Replace key" : "Save key"}
        </Button>
        {hasKey && (
          <>
            <Button type="button" variant="secondary" onClick={() => setConfirmRemove(true)} disabled={removeMutation.isPending}>
              <FaTrash aria-hidden="true" />
              Remove key
            </Button>
            <Button type="button" variant="secondary" onClick={() => testMutation.mutate()} disabled={testMutation.isPending}>
              {testMutation.isPending ? "Testing…" : "Test saved key"}
            </Button>
          </>
        )}
      </div>

      {testResult?.success && (
        <div className="flex flex-wrap items-center gap-2" role="status">
          <StatusBadge variant="success">Key verified</StatusBadge>
          <span className="text-xs text-muted-foreground tabular-nums">{testResult.latencyMs} ms</span>
        </div>
      )}
      <FormFieldError message={testError} />

      <GeminiApiKeyGuide />

      <Modal
        isOpen={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        type="warning"
        title="Remove Gemini API key?"
        message={removeMessage}
        // The failure is reported above, so the dialog only has to close.
        onConfirm={() => removeMutation.mutateAsync().catch(() => {})}
        confirmText="Remove key"
        loading={removeMutation.isPending}
      />
    </>
  );
}
