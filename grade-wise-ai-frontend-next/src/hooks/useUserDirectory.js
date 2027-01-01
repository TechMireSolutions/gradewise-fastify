"use client";

import { useEffect, useState } from "react";
import useDebouncedCallback from "@/hooks/useDebouncedCallback.js";
import useUserManagement from "@/hooks/useUserManagement.js";
import { fetchAdminUsersAPI } from "@/features/admin/api.js";
import { exportUsersToCsv } from "@/utils/exportCsv.js";
import { fetchAllPages } from "@/utils/fetchAllPages.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** The most users the backend returns in one request. */
const EXPORT_PAGE_SIZE = 200;

/**
 * Shared controller of the user list.
 * Handles initial load, debounced search, filters, paging, refresh and CSV export.
 */
export default function useUserDirectory() {
  const management = useUserManagement();
  const { fetchUsers, showModal, searchQuery, setSearchQuery, roleFilter, setRoleFilter, statusFilter, setStatusFilter } = management;
  const [exporting, setExporting] = useState(false);
  const searchLater = useDebouncedCallback((term) => fetchUsers({ search: term.trim(), page: 1 }));

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearchChange = (term) => {
    setSearchQuery(term);
    searchLater.run(term);
  };

  const applyFilters = ({ search = searchQuery, role = roleFilter, status = statusFilter }) => {
    searchLater.cancel();
    setSearchQuery(search);
    setRoleFilter(role);
    setStatusFilter(status);
    fetchUsers({ search: search.trim(), role, status, page: 1 });
  };

  /** Exports every user matching the current search and filters, not only the page shown. */
  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const users = await fetchAllPages(async (page) => {
        const { data } = await fetchAdminUsersAPI({
          search: searchQuery.trim() || undefined,
          role: roleFilter || undefined,
          status: statusFilter || undefined,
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
    handleRoleFilterChange: (role) => applyFilters({ role }),
    handleStatusFilterChange: (status) => applyFilters({ status }),
    handleClearFilters: () => applyFilters({ search: "", role: "", status: "" }),
    handlePageChange: (page) => fetchUsers({ page }),
    handleRefresh: () => fetchUsers(),
    handleExportCsv,
  };
}
