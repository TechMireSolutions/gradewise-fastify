"use client";

import { useQueryClient } from "@tanstack/react-query";
import { FaKey } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, cardHeader } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import GeminiKeyForm from "@/components/assessments/GeminiKeyForm.jsx";
import { SAVED_GEMINI_KEY, useByokPolicy, useGeminiKeyStatus } from "@/hooks/useByokPolicy.js";

/** What the key is used for, by key owner. */
const PURPOSE = {
  instructor: {
    name: "AI generation",
    saveHint: "Save your own Gemini API key to use it for AI question generation.",
  },
  student: {
    name: "exam grading",
    saveHint: "Save your own Gemini API key to use it for grading your exams.",
  },
};

/** The signed-in user's own Gemini key. `owner` is "instructor" (all staff) or "student". */
export default function GeminiApiKeyCard({ owner }) {
  const savedKey = SAVED_GEMINI_KEY[owner];
  const purpose = PURPOSE[owner];
  const queryClient = useQueryClient();
  const statusQuery = useGeminiKeyStatus(owner);
  const policyQuery = useByokPolicy();

  const hasKey = Boolean(statusQuery.data?.hasGeminiApiKey);
  const mode = policyQuery.data?.[owner] ?? "optional";
  const isLoading = statusQuery.isLoading || policyQuery.isLoading;

  return (
    <div className={cn(card)}>
      <div className={cardHeader}>
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <FaKey className="text-primary" />
          Gemini API key
        </h2>
      </div>

      <div className="p-6 sm:p-8 space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Checking Gemini API key settings…</p>
        ) : mode === "disabled" ? (
          <p className="text-sm text-muted-foreground text-pretty">
            The administrator has disabled personal Gemini API keys. The platform&apos;s configured
            provider is used for {purpose.name}.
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
                  The administrator requires your own Gemini key for {purpose.name}.
                </span>
              )}
            </div>
            <p className="text-sm text-secondary-foreground text-pretty">
              {hasKey ? "A Gemini API key is saved for your account." : purpose.saveHint}
            </p>
            <GeminiKeyForm
              id="profile-gemini-api-key"
              hasKey={hasKey}
              requests={savedKey}
              onChanged={() => queryClient.invalidateQueries({ queryKey: savedKey.queryKey })}
              removeMessage={`The platform provider will be used for ${purpose.name}, or a new key will be required, depending on the administrator's rules.`}
            />
          </>
        )}
      </div>
    </div>
  );
}
