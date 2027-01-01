"use client";

import { page, pageInner } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import { MONTHLY_CHART } from "@/components/analytics/AnalyticsContent.jsx";
import ResultsSnapshot from "@/components/analytics/ResultsSnapshot.jsx";
import { useSiteAnalytics } from "@/hooks/useAnalytics.js";
import { toMonthPoints } from "@/utils/analytics.js";
import useUserDirectory from "@/hooks/useUserDirectory.js";
import AdminHeader from "./components/AdminHeader.jsx";
import AdminStatsSection from "./components/AdminStatsSection.jsx";
import AdminUsersSection from "./components/AdminUsersSection.jsx";
import UserManagementModals from "@/components/admin/UserManagementModals.jsx";

export default function AdminDashboard() {
  const management = useUserDirectory();
  const { data: results } = useSiteAnalytics();
  const {
    user,
    users,
    totalUsers,
    loading,
    actionLoading,
    stats,
    searchQuery,
    roleFilter,
    openCreateModal,
    openRoleModal,
    handleSearchChange,
    handleRoleFilterChange,
    handleRefresh,
    handleExportCsv,
  } = management;

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <AdminHeader
          user={user}
          onOpenCreateModal={openCreateModal}
        />

        <AdminStatsSection
          stats={stats}
          totalUsers={totalUsers}
          loading={loading && totalUsers === null}
        />

        <ResultsSnapshot
          title="Results of all students"
          figures={results}
          points={toMonthPoints(results?.progress)}
          chart={MONTHLY_CHART}
          href="/admin/analytics"
        />

        <AdminUsersSection
          users={users}
          matchCount={management.matchCount}
          currentPage={management.currentPage}
          pageSize={management.pageSize}
          onPageChange={management.handlePageChange}
          loading={loading}
          hasLoaded={management.hasLoaded}
          loadError={management.loadError}
          exporting={management.exporting}
          onClearFilters={management.handleClearFilters}
          currentUserId={user?.id}
          actionLoading={actionLoading}
          onRefresh={handleRefresh}
          onOpenCreateModal={openCreateModal}
          onOpenRoleModal={openRoleModal}
          onExportCsv={handleExportCsv}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          roleFilter={roleFilter}
          onRoleFilterChange={handleRoleFilterChange}
        />
      </MainLandmark>

      <UserManagementModals management={management} />
    </div>
  );
}
