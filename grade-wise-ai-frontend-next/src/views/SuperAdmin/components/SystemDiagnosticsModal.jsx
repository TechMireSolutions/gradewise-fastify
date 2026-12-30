"use client";

import { useState } from "react";
import { FaCopy, FaCheck, FaTerminal } from "react-icons/fa";
import { Button, DialogShell } from "@/components/ui/index.js";

export default function SystemDiagnosticsModal({
  isOpen,
  onClose,
  healthData,
}) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const jsonString = JSON.stringify(healthData || {}, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  return (
    <DialogShell
      isOpen={isOpen}
      onClose={onClose}
      title="System Diagnostics Dump"
      subtitle="Raw JSON diagnostic report from the backend /api/health probe."
      icon={<FaTerminal className="w-4 h-4" aria-hidden="true" />}
      maxWidth="max-w-2xl"
    >
      {/* Content */}
      <div className="p-6 sm:p-8 space-y-4">
        <div className="relative">
          <pre className="p-4 rounded-xl bg-input border border-border text-xs font-mono text-secondary-foreground overflow-x-auto max-h-[50vh] overscroll-contain leading-relaxed select-text">
            {jsonString}
          </pre>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 w-full sm:w-auto"
          >
            {copied ? <FaCheck className="text-emerald-700 dark:text-emerald-400" aria-hidden="true" /> : <FaCopy aria-hidden="true" />}
            {copied ? "Copied Diagnostics" : "Copy to Clipboard"}
          </Button>

          <Button
            type="button"
            variant="primary"
            onClick={onClose}
            className="w-full sm:w-auto"
          >
            Done
          </Button>
        </div>
      </div>
    </DialogShell>
  );
}
