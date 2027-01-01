"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { ErrorState, LoadingSpinner, Modal } from "@/components/ui/index.js";
import { useMarkingSetActions, useMarkingSets } from "@/hooks/useMarkingSets.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getTypeMeta } from "../utils/questionBlockTypes.js";
import MarkingSetDialog from "./MarkingSetDialog.jsx";
import MarkingSummary from "./MarkingSummary.jsx";

const ICON_BUTTON =
  "flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50";

/** The marking sets of an institute, or without an `instituteId` the signed-in person's own. */
export default function MarkingSetList({ instituteId = null, canManage = true, emptyText }) {
  const { sets, isLoading, hasFailed, reload } = useMarkingSets(instituteId);
  const { isBusy, create, update, remove } = useMarkingSetActions(instituteId);
  const [dialog, setDialog] = useState({ type: null, set: null });
  const close = () => setDialog((current) => ({ ...current, type: null }));

  if (isLoading) return <LoadingSpinner />;
  if (hasFailed) return <ErrorState title="Could not load the marking sets" onRetry={reload} />;

  return (
    <div className="space-y-4">
      {sets.length === 0 ? (
        <p className="max-w-prose text-sm text-muted-foreground text-pretty">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-border">
          {sets.map((set) => (
            <li key={set.id} className="flex items-start gap-3 py-4 first:pt-0">
              <div className="min-w-0 flex-1">
                <h3 className="font-medium text-foreground break-words">
                  <bdi>{set.name}</bdi>
                </h3>
                <p className="mb-2 text-xs text-muted-foreground">{getTypeMeta(set.questionType).label}</p>
                <MarkingSummary marking={set} />
              </div>
              {canManage && (
                <div className="flex shrink-0">
                  <button type="button" aria-label={`Change marking set ${set.name}`} onClick={() => setDialog({ type: "edit", set })} disabled={isBusy} className={cn(ICON_BUTTON, focusRing)}>
                    <FiEdit2 aria-hidden="true" />
                  </button>
                  <button type="button" aria-label={`Delete marking set ${set.name}`} onClick={() => setDialog({ type: "delete", set })} disabled={isBusy} className={cn(ICON_BUTTON, focusRing)}>
                    <FiTrash2 aria-hidden="true" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {canManage && (
        <button type="button" onClick={() => setDialog({ type: "edit", set: null })} className={cn(btnSm.secondary, focusRing)}>
          <FiPlus aria-hidden="true" />
          New marking set
        </button>
      )}

      {dialog.type === "edit" && (
        <MarkingSetDialog set={dialog.set} onSubmit={(values) => (dialog.set ? update(dialog.set.id, values) : create(values))} onClose={close} />
      )}
      <Modal
        isOpen={dialog.type === "delete"}
        onClose={close}
        type="warning"
        title="Delete this marking set?"
        message={`“${dialog.set?.name}” will be deleted. Assessments that use it keep their rules.`}
        confirmText="Delete set"
        onConfirm={() => remove(dialog.set).catch((error) => toast.error(getErrorMessage(error)))}
      />
    </div>
  );
}
