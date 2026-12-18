"use client";

import { FaKey } from "react-icons/fa";
import { Input, Label, PasswordInput, Select } from "@/components/ui";
import {
  GRADING_PROVIDERS,
  getDefaultGradingModel,
} from "@/utils/gradingProviders.js";

export default function ByokGradingSettings({ value, onChange, error = null }) {
  const provider = value?.provider ?? GRADING_PROVIDERS[0].value;
  const model = value?.model ?? "";
  const apiKey = value?.apiKey ?? "";

  const handleProviderChange = (event) => {
    const nextProvider = event.target.value;
    onChange({
      ...value,
      provider: nextProvider,
      model: getDefaultGradingModel(nextProvider),
    });
  };

  return (
    <details className="rounded-xl border border-border bg-input text-start">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-foreground">
        Use your own AI provider for grading (optional)
      </summary>

      <div className="space-y-3 border-t border-border px-4 pb-4 pt-3">
        <p id="byok-help" className="text-xs text-muted-foreground text-pretty">
          Optional. Your API key is used only for grading this submission, is never stored or
          shown again, and is sent only when you submit. Leave it empty to use the platform&apos;s
          configured grader.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="byok-provider">Provider</Label>
            <Select
              id="byok-provider"
              value={provider}
              onChange={handleProviderChange}
              aria-describedby="byok-help"
            >
              {GRADING_PROVIDERS.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="byok-model">Model</Label>
            <Input
              id="byok-model"
              value={model}
              onChange={(event) => onChange({ ...value, model: event.target.value })}
              placeholder={getDefaultGradingModel(provider)}
              hasIcon={false}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="byok-help"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="byok-api-key">API key (optional)</Label>
          <PasswordInput
            id="byok-api-key"
            name="byok-api-key"
            value={apiKey}
            onChange={(event) => onChange({ ...value, apiKey: event.target.value })}
            placeholder="Leave empty to use the platform grader"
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
        </div>
      </div>
    </details>
  );
}
