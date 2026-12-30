"use client";

import { useEffect, useRef, useCallback } from "react";
import useUserManagement from "@/hooks/useUserManagement.js";
import { exportUsersToCsv } from "@/utils/exportCsv.js";

/**
 * Shared user directory controller for Admin and Super Admin user tables.
 * Handles initial load, debounced search, role filtering, refresh, and CSV export.
 */
export default function useUserDirectory() {
  const management = useUserManagement();
  const {
    users,
    fetchUsers,
    searchQuery,
    setSearchQuery,
    roleFilter,
    setRoleFilter,
  } = management;

  const isFirstMount = useRef(true);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetchUsers({ search: searchQuery || undefined, role: roleFilter || undefined });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, fetchUsers]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchChange = useCallback(
    (term) => {
      setSearchQuery(term);
    },
    [setSearchQuery]
  );

  const handleRoleFilterChange = useCallback(
    (role) => {
      setRoleFilter(role);
      fetchUsers({ role: role || undefined, search: searchQuery || undefined });
    },
    [setRoleFilter, fetchUsers, searchQuery]
  );

  const handleRefresh = useCallback(() => {
    fetchUsers({ search: searchQuery || undefined, role: roleFilter || undefined });
  }, [fetchUsers, searchQuery, roleFilter]);

  const handleExportCsv = useCallback(() => {
    exportUsersToCsv(users);
  }, [users]);

  return {
    ...management,
    handleSearchChange,
    handleRoleFilterChange,
    handleRefresh,
    handleExportCsv,
  };
}
