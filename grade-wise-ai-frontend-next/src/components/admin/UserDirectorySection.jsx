"use client";

import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { FaUsers, FaSync } from "react-icons/fa";
import { Button, EmptyState, ErrorState, Pagination, SearchField, Select } from "@/components/ui/index.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import { ROLE_LABELS } from "@/utils/roleDisplay.js";
import UserManagementTable from "@/components/admin/UserManagementTable.jsx";

const ROLE_OPTIONS = ["super_admin", "admin", "instructor", "student"].map((value) => ({ value, label: ROLE_LABELS[value] }));
const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "stopped", label: "Stopped" },
];

function FilterSelect({ label, allLabel, options, value, onChange }) {
  return (
    <div className="w-auto min-w-[130px]">
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="py-2 px-3 min-h-11 w-auto"
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** The searchable list of all users. `management` is what `useUserDirectory` returns. */
export default function UserDirectorySection({ management }) {
  const { users, matchCount, loading, hasLoaded, loadError, searchQuery, roleFilter, statusFilter } = management;
  const isFiltered = Boolean(searchQuery.trim() || roleFilter || statusFilter);

  return (
    <div className={cn(card, "@container overflow-hidden hover:border-primary/30 transition duration-200")}>
      <div className="px-6 py-4 border-b border-border bg-input">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
              <FaUsers className="text-primary" aria-hidden="true" />
              All users
              <span className="text-xs font-normal text-muted-foreground ms-1">
                {hasLoaded && `(${matchCount} ${matchCount === 1 ? "account" : "accounts"})`}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
            <div className="w-full sm:w-64">
              <SearchField
                placeholder="Search name or email..."
                value={searchQuery}
                onChange={(e) => management.handleSearchChange(e.target.value)}
                onClear={() => management.handleSearchChange("")}
              />
            </div>
            <FilterSelect
              label="Filter by role"
              allLabel="All roles"
              options={ROLE_OPTIONS}
              value={roleFilter}
              onChange={management.handleRoleFilterChange}
            />
            <FilterSelect
              label="Filter by status"
              allLabel="Any status"
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={management.handleStatusFilterChange}
            />

            <Button
              type="button"
              variant="secondary"
              onClick={management.handleRefresh}
              aria-label="Refresh user list"
              size="sm"
            >
              <FaSync aria-hidden="true" className={loading ? "animate-spin" : ""} />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {loadError ? (
        <ErrorState
          title="Could not load users"
          message={loadError}
          onRetry={management.handleRefresh}
          retrying={loading}
          className="border-0 shadow-none"
        />
      ) : !hasLoaded ? (
        <CardListSkeleton count={5} className="p-6" />
      ) : isFiltered && users.length === 0 ? (
        <EmptyState
          icon={FaUsers}
          title="No matches"
          description="No users match your search and filters."
          action={
            <Button type="button" variant="secondary" onClick={management.handleClearFilters}>
              Clear filters
            </Button>
          }
          className="border-0 shadow-none"
        />
      ) : (
        <>
          <UserManagementTable users={users} actions={management.rowActions} />
          <Pagination
            label="User list pages"
            page={management.currentPage}
            pageSize={management.pageSize}
            total={matchCount}
            onPageChange={management.handlePageChange}
            disabled={loading}
          />
        </>
      )}
    </div>
  );
}
