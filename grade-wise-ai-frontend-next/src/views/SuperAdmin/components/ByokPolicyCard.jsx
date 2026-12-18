"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { FaUserShield } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, cardHeader } from "@/lib/ui.js";
import { Button, Label, Select } from "@/components/ui";
import {
  fetchByokPolicyApi,
  updateByokPolicyApi,
} from "@/features/ai-config/api.js";

const MODES = [
  { value: "disabled", label: "Disabled — always use platform keys" },
  { value: "optional", label: "Optional — users may bring their own key" },
  { value: "required", label: "Required — users must provide their own key" },
];

export default function ByokPolicyCard() {
  const queryClient = useQueryClient();
  const [policy, setPolicy] = useState({ instructor: "optional", student: "optional" });

  const policyQuery = useQuery({
    queryKey: ["byok-policy"],
    queryFn: async () => {
      const response = await fetchByokPolicyApi();
      return response.data?.data ?? null;
    },
    staleTime: 30_000,
  });

  useEffect(() => {
    if (policyQuery.data) setPolicy(policyQuery.data);
  }, [policyQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (next) => updateByokPolicyApi(next),
    onSuccess: (response) => {
      if (!response.data?.success) {
        toast.error(response.data?.message || "Could not update the BYOK policy.");
        return;
      }
      if (response.data?.data) setPolicy(response.data.data);
      queryClient.invalidateQueries({ queryKey: ["byok-policy"] });
      toast.success("BYOK policy updated.");
    },
    onError: (err) => {
      toast.error(err?.message || "Could not update the BYOK policy.");
    },
  });

  const handleSave = () => {
    saveMutation.mutate({ instructor: policy.instructor, student: policy.student });
  };

  return (
    <div className={cn(card, "shadow-2xl mb-6 sm:mb-8")}>
      <div className={cardHeader}>
        <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
          <FaUserShield className="text-indigo-500 dark:text-indigo-400" />
          Gemini BYOK policy
        </h2>
        <p className="text-xs text-muted-foreground mt-1 text-pretty">
          Control whether instructors and students may or must use their own Google Gemini API key.
        </p>
      </div>

      <div className="p-4 sm:p-6 lg:p-8 space-y-4">
        {policyQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading BYOK policy…</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="byok-instructor-mode">Instructor BYOK</Label>
                <Select
                  id="byok-instructor-mode"
                  value={policy.instructor}
                  onChange={(event) =>
                    setPolicy((prev) => ({ ...prev, instructor: event.target.value }))
                  }
                  disabled={saveMutation.isPending}
                >
                  {MODES.map((mode) => (
                    <option key={mode.value} value={mode.value}>
                      {mode.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="byok-student-mode">Student BYOK</Label>
                <Select
                  id="byok-student-mode"
                  value={policy.student}
                  onChange={(event) =>
                    setPolicy((prev) => ({ ...prev, student: event.target.value }))
                  }
                  disabled={saveMutation.isPending}
                >
                  {MODES.map((mode) => (
                    <option key={mode.value} value={mode.value}>
                      {mode.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <p className="text-xs text-muted-foreground text-pretty">
              <strong className="text-foreground">Disabled</strong>: platform providers are always used.{" "}
              <strong className="text-foreground">Optional</strong>: users may provide their own Gemini
              key, otherwise platform providers are used. <strong className="text-foreground">Required</strong>:
              AI generation or submission needs a Gemini key first.
            </p>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="primary"
                onClick={handleSave}
                disabled={saveMutation.isPending || policyQuery.isLoading}
              >
                {saveMutation.isPending ? "Saving…" : "Save BYOK policy"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
