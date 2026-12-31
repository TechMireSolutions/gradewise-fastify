"use client";

import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { FaUsers, FaSync, FaUserPlus, FaFileCsv } from "react-icons/fa";
import { Button, EmptyState, ErrorState, Pagination, SearchField, Select } from "@/components/ui/index.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import UserManagementTable from "@/components/admin/UserManagementTable.jsx";

export default function UserDirectorySection({
  eyebrow,
  title,
  roleOptions = [],
  users = [],
  matchCount = 0,
  currentPage = 1,
  pageSize,
  onPageChange,
  loading = false,
  hasLoaded = true,
  loadError = null,
  exporting = false,
  onClearFilters,
  currentUserId,
  actionLoading,
  onRefresh,
  onOpenCreateModal,
  onOpenRoleModal,
  onDelete,
  onExportCsv,
  canDelete = false,
  searchQuery = "",
  onSearchChange,
  roleFilter = "",
  onRoleFilterChange,
}) {
  const isFiltered = Boolean(searchQuery.trim() || roleFilter);

  return (
    <div className={cn(card, "@container shadow-2xl overflow-hidden hover:border-indigo-500/30 transition duration-200")}>
      <div className="px-6 py-4 border-b border-border bg-input">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">
              {eyebrow}
            </p>
            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
              <FaUsers className="text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
              {title}
              <span className="text-xs font-normal text-muted-foreground ms-1">
                {hasLoaded && `(${matchCount} ${matchCount === 1 ? "account" : "accounts"})`}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
            {onSearchChange && (
              <div className="w-full sm:w-64">
                <SearchField
                  placeholder="Search name or email..."
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onClear={() => onSearchChange("")}
                />
              </div>
            )}

            {onRoleFilterChange && roleOptions.length > 0 && (
              <div className="w-auto min-w-[130px]">
                <Select
                  value={roleFilter}
                  onChange={(e) => onRoleFilterChange(e.target.value)}
                  aria-label="Filter by role"
                  className="py-2 px-3 min-h-11 w-auto"
                >
                  <option value="">All Roles</option>
                  {roleOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <Button
              type="button"
              variant="secondary"
              onClick={onRefresh}
              aria-label="Refresh user list"
              size="sm"
            >
              <FaSync aria-hidden="true" className={loading ? "animate-spin" : ""} />
              Refresh
            </Button>

            {onExportCsv && (
              <Button
                type="button"
                variant="secondary"
                onClick={onExportCsv}
                loading={exporting}
                aria-label="Export users to CSV"
                size="sm"
              >
                <FaFileCsv className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                Export
              </Button>
            )}

            {onOpenCreateModal && (
              <Button
                type="button"
                variant="primary"
                onClick={onOpenCreateModal}
                size="sm"
                className="whitespace-nowrap"
              >
                <FaUserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                Add User
              </Button>
            )}
          </div>
        </div>
      </div>

      {loadError ? (
        <ErrorState
          title="Could not load users"
          message={loadError}
          onRetry={onRefresh}
          retrying={loading}
          className="border-0 shadow-none"
        />
      ) : !hasLoaded ? (
        <CardListSkeleton count={5} className="p-6" />
      ) : isFiltered && users.length === 0 ? (
        <EmptyState
          icon={FaUsers}
          title="No matches"
          description="No users match your search and role filter."
          action={
            <Button type="button" variant="secondary" onClick={onClearFilters}>
              Clear filters
            </Button>
          }
          className="border-0 shadow-none"
        />
      ) : (
        <>
          <UserManagementTable
            users={users}
            currentUserId={currentUserId}
            actionLoading={actionLoading}
            onOpenRoleModal={onOpenRoleModal}
            onDelete={onDelete}
            canDelete={canDelete}
          />
          <Pagination
            label="User list pages"
            page={currentPage}
            pageSize={pageSize}
            total={matchCount}
            onPageChange={onPageChange}
            disabled={loading}
          />
        </>
      )}
    </div>
  );
}
