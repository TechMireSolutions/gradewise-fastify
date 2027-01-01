"use client";

import { useState, useEffect } from "react";
import { FaShieldAlt, FaExclamationTriangle } from "react-icons/fa";
import { DialogActions, DialogShell } from "@/components/ui/index.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { UserAvatar } from "@/components/admin/UserCells.jsx";
import RoleSelectorCards from "@/components/admin/RoleSelectorCards.jsx";
import { formatRole } from "@/utils/roleDisplay.js";
import { getSignInName } from "@/utils/signInName.js";

export default function ChangeRoleModal({
  isOpen,
  onClose,
  user,
  onRoleChange,
  loading = false,
}) {
  const [selectedRole, setSelectedRole] = useState(user?.role || "student");

  useEffect(() => {
    if (user?.role) {
      setSelectedRole(user.role);
    }
  }, [user]);

  if (!isOpen || !user) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedRole === user.role) return;
    await onRoleChange(user.id, selectedRole, user.name);
  };

  const isUnchanged = selectedRole === user.role;
  const isPromotingToAdmin = selectedRole === "admin" && user.role !== "admin";

  return (
    <DialogShell
      isOpen={isOpen}
      onClose={onClose}
      title="Change User Role"
      subtitle="Update account privileges and access permissions."
      icon={<FaShieldAlt className="w-4 h-4" aria-hidden="true" />}
      maxWidth="max-w-xl"
      preventClose={loading}
    >
      <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-4 p-4 rounded-lg bg-input border border-border">
          <UserAvatar userData={user} className="size-12" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-foreground text-base truncate">{user.name}</h3>
              <StatusBadge size="sm">Current: {formatRole(user.role)}</StatusBadge>
            </div>
            <p className="text-xs text-muted-foreground truncate mt-0.5">{getSignInName(user)}</p>
          </div>
        </div>

        <div>
          <p className="block text-sm font-semibold text-foreground mb-3">
            Assign New Role
          </p>
          <RoleSelectorCards
            value={selectedRole}
            onChange={setSelectedRole}
            currentRole={user.role}
            layout="list"
            ariaLabel="Assign New Role"
          />
        </div>

        {isPromotingToAdmin && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 flex items-start gap-3 text-xs sm:text-sm">
            <FaExclamationTriangle className="text-amber-700 dark:text-amber-400 text-lg flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong className="block text-amber-700 dark:text-amber-300 font-semibold mb-0.5">
                Changing to Admin
              </strong>
              <p className="text-muted-foreground leading-relaxed text-pretty">
                An admin sees every user, exam and result, and can stop accounts and change AI keys. Only you can take this role away again.
              </p>
            </div>
          </div>
        )}

        <DialogActions
          onCancel={onClose}
          loading={loading}
          disabled={isUnchanged}
          loadingLabel="Updating..."
        >
          Update Role
        </DialogActions>
      </form>
    </DialogShell>
  );
}
