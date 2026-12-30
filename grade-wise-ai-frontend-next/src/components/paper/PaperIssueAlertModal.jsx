"use client";

import { cn } from "@/lib/cn.js";
import { btn } from "@/lib/ui.js";
import Modal from "@/components/ui/Modal.jsx";
import { FaEdit, FaExclamationTriangle } from "react-icons/fa";

export default function PaperIssueAlertModal({
  issueAlert,
  onClose,
  onEnterEditMode,
}) {
  return (
    <Modal
      isOpen={issueAlert.isOpen}
      onClose={onClose}
      type="warning"
      title={issueAlert.title}
      zIndex="z-[120]"
      actions={
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className={cn(btn.secondary, "w-full sm:w-auto text-xs py-2.5 px-4 font-semibold min-h-11")}
          >
            Cancel / Stay on Settings
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEnterEditMode();
            }}
            className={cn(
              btn.primary,
              "w-full sm:w-auto text-xs py-2.5 px-4 font-bold flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 min-h-11"
            )}
          >
            <FaEdit className="w-3.5 h-3.5" />
            <span>Fix in Edit Mode</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-start">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
          <FaExclamationTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              {issueAlert.message}
            </p>
            {issueAlert.details && (
              <p className="text-xs text-muted-foreground leading-relaxed">
                {issueAlert.details}
              </p>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
