"use client";

import { useEffect, useRef } from "react";
import useUserManagement from "@/hooks/useUserManagement.js";

export default function useSuperAdminUsers() {
  const {
    user,
    users,
    totalUsers,
    loading,
    actionLoading,
    modal,
    closeModal,
    fetchUsers,
    handleRoleChange,
    handleCreateUser,
    handleDeleteUser,
    confirmDeleteUser,
    stats,
    searchQuery,
    setSearchQuery,
    roleFilter,
    setRoleFilter,
    activeModal,
    selectedUser,
    openCreateModal,
    openRoleModal,
    closeActiveModal,
  } = useUserManagement();

  const isFirstMount = useRef(true);

  // Initial fetch on mount
  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Debounced search effect (300ms)
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetchUsers({ search: searchQuery, role: roleFilter || undefined });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, fetchUsers]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchChange = (term) => {
    setSearchQuery(term);
  };

  const handleRoleFilterChange = (role) => {
    setRoleFilter(role);
    fetchUsers({ role: role || undefined, search: searchQuery || undefined });
  };

  const handleExportCsv = () => {
    if (!users || users.length === 0) return;
    const headers = ["ID", "Name", "Email", "Role", "Verified", "Created At"];
    const rows = users.map((u) => [
      u.id,
      `"${(u.name || "").replace(/"/g, '""')}"`,
      `"${(u.email || "").replace(/"/g, '""')}"`,
      u.role,
      u.verified ? "Yes" : "No",
      u.createdAt || u.created_at || "",
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `gradewise_users_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return {
    user,
    users,
    totalUsers,
    loading,
    actionLoading,
    modal,
    closeModal,
    fetchUsers,
    handleRoleChange,
    handleCreateUser,
    handleDeleteUser,
    confirmDeleteUser,
    stats,
    searchQuery,
    roleFilter,
    activeModal,
    selectedUser,
    openCreateModal,
    openRoleModal,
    closeActiveModal,
    handleSearchChange,
    handleRoleFilterChange,
    handleExportCsv,
  };
}
