"use client";

import { useState, useEffect } from "react";
import { FaShieldAlt, FaExclamationTriangle } from "react-icons/fa";
import { Button, DialogShell } from "@/components/ui/index.js";
import RoleSelectorCards from "@/components/admin/RoleSelectorCards.jsx";
import { getRoleBadgeColor, getRoleAvatarBg, formatRole } from "@/utils/roleDisplay.js";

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
    await onRoleChange(user.id, selectedRole, user.name, user.email);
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
        <div className="flex items-center gap-4 p-4 rounded-xl bg-input border border-border">
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold shadow-lg flex-shrink-0 bg-gradient-to-br ${getRoleAvatarBg(
              user.role
            )}`}
          >
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-foreground text-base truncate">{user.name}</h3>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl text-xs font-semibold ${getRoleBadgeColor(
                  user.role
                )}`}
              >
                Current: {formatRole(user.role)}
              </span>
            </div>
            <p className="text-xs text-muted-foreground truncate mt-0.5">{user.email}</p>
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
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm">
            <FaExclamationTriangle className="text-amber-700 dark:text-amber-400 text-lg flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong className="block text-amber-700 dark:text-amber-300 font-semibold mb-0.5">
                Elevating to Administrator
              </strong>
              <p className="text-muted-foreground leading-relaxed text-pretty">
                Admins have permissions to view all users, promote instructors and students, and access institutional metrics.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={loading}
            disabled={isUnchanged}
            className="w-full sm:w-auto"
          >
            {loading ? "Updating..." : "Update Role"}
          </Button>
        </div>
      </form>
    </DialogShell>
  );
}
