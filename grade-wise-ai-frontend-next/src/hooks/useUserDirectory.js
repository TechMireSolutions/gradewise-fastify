"use client";

import { useEffect, useRef, useState } from "react";
import useUserManagement from "@/hooks/useUserManagement.js";
import { fetchAdminUsersAPI } from "@/features/admin/api.js";
import { exportUsersToCsv } from "@/utils/exportCsv.js";
import { fetchAllPages } from "@/utils/fetchAllPages.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** The most users the backend returns in one request. */
const EXPORT_PAGE_SIZE = 200;
const SEARCH_DELAY_MS = 300;

/**
 * Shared user directory controller for Admin and Super Admin user tables.
 * Handles initial load, debounced search, role filtering, paging, refresh and CSV export.
 */
export default function useUserDirectory() {
  const management = useUserManagement();
  const { fetchUsers, showModal, searchQuery, setSearchQuery, roleFilter, setRoleFilter } = management;
  const [exporting, setExporting] = useState(false);
  const searchTimer = useRef(null);

  useEffect(() => {
    fetchUsers();
    return () => clearTimeout(searchTimer.current);
  }, [fetchUsers]);

  const handleSearchChange = (term) => {
    setSearchQuery(term);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => fetchUsers({ search: term.trim(), page: 1 }), SEARCH_DELAY_MS);
  };

  const applyFilters = (search, role) => {
    clearTimeout(searchTimer.current);
    setSearchQuery(search);
    setRoleFilter(role);
    fetchUsers({ search: search.trim(), role, page: 1 });
  };

  /** Exports every user matching the current search and role, not only the page shown. */
  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const users = await fetchAllPages(async (page) => {
        const { data } = await fetchAdminUsersAPI({
          search: searchQuery.trim() || undefined,
          role: roleFilter || undefined,
          page,
          limit: EXPORT_PAGE_SIZE,
        });
        return { items: data.users, total: data.total };
      });
      if (users.length === 0) showModal("info", "Nothing to Export", "No users match the current filters.");
      else exportUsersToCsv(users);
    } catch (error) {
      showModal("error", "Export Failed", getErrorMessage(error, "The user list could not be exported."));
    } finally {
      setExporting(false);
    }
  };

  return {
    ...management,
    exporting,
    handleSearchChange,
    handleRoleFilterChange: (role) => applyFilters(searchQuery, role),
    handleClearFilters: () => applyFilters("", ""),
    handlePageChange: (page) => fetchUsers({ page }),
    handleRefresh: () => fetchUsers(),
    handleExportCsv,
  };
}
