"use client";

import Link from "next/link";
import { FaFileCsv, FaHistory, FaUserPlus } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { btn, focusRing, page, pageInner } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import UserDirectorySection from "@/components/admin/UserDirectorySection.jsx";
import UserManagementModals from "@/components/admin/UserManagementModals.jsx";
import UserStatsGrid from "@/components/admin/UserStatsGrid.jsx";
import { Button } from "@/components/ui/index.js";
import useUserDirectory from "@/hooks/useUserDirectory.js";

export default function AdminUsers() {
  const management = useUserDirectory();

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Administration"
          title="Users"
          description="Find people, add accounts, change roles and stop accounts."
        >
          <Link href="/admin/activity" className={cn(btn.secondary, focusRing)}>
            <FaHistory className="size-3.5" aria-hidden="true" />
            Activity log
          </Link>
          <Button
            variant="secondary"
            onClick={management.handleExportCsv}
            loading={management.exporting}
            title="Download the user list as CSV"
          >
            <FaFileCsv className="size-3.5" aria-hidden="true" />
            Export CSV
          </Button>
          <Button variant="primary" onClick={management.openCreateModal}>
            <FaUserPlus className="size-3.5" aria-hidden="true" />
            Add user
          </Button>
        </PageHeader>

        <UserStatsGrid
          stats={management.stats}
          totalUsers={management.totalUsers}
          activeRole={management.roleFilter}
          onSelectRole={management.handleRoleFilterChange}
        />

        <UserDirectorySection management={management} />
      </MainLandmark>

      <UserManagementModals management={management} />
    </div>
  );
}
