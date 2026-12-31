"use client";

import { FaTrash, FaExclamationTriangle } from "react-icons/fa";
import { DialogActions, DialogShell } from "@/components/ui/index.js";
import { getRoleBadgeColor, formatRole } from "@/utils/roleDisplay.js";
import { getSignInName } from "@/utils/signInName.js";

export default function DeleteUserModal({
  isOpen,
  onClose,
  user,
  onConfirm,
  loading = false,
}) {
  if (!isOpen || !user) return null;

  const targetName = user.name || "this user";
  const signInName = getSignInName(user);
  const targetRole = user.role || "";

  return (
    <DialogShell
      isOpen={isOpen}
      onClose={onClose}
      title="Confirm User Deletion"
      subtitle="Permanent account removal"
      titleClassName="text-red-700 dark:text-red-400"
      borderClassName="border-red-500/30"
      iconClassName="bg-red-600/10 text-red-700 dark:text-red-300"
      icon={<FaTrash className="w-4 h-4" aria-hidden="true" />}
      maxWidth="max-w-lg"
      preventClose={loading}
    >
      <div className="p-6 sm:p-8 space-y-5">
        <div className="p-4 rounded-lg bg-input border border-border">
          <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
            <span className="font-semibold text-foreground text-base">{targetName}</span>
            {targetRole && (
              <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-semibold ${getRoleBadgeColor(targetRole)}`}>
                {formatRole(targetRole)}
              </span>
            )}
          </div>
          {signInName && <p className="text-xs text-muted-foreground">{signInName}</p>}
        </div>

        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-start gap-3 text-xs sm:text-sm">
          <FaExclamationTriangle className="text-red-700 dark:text-red-400 text-lg flex-shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong className="block text-red-700 dark:text-red-400 font-semibold mb-1">
              This action is irreversible
            </strong>
            <p className="text-secondary-foreground leading-relaxed text-pretty">
              The account and its sessions end immediately. For a student, this also deletes their enrollments, exam attempts and results. An account that still owns assessments cannot be deleted, because that would erase every student result in them.
            </p>
          </div>
        </div>

        <DialogActions
          onCancel={onClose}
          onConfirm={onConfirm}
          variant="danger"
          loading={loading}
          loadingLabel="Deleting..."
        >
          Delete User
        </DialogActions>
      </div>
    </DialogShell>
  );
}
