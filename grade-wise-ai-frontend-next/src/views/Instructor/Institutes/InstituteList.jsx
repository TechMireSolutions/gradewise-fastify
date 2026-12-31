"use client";

import Link from "next/link";
import { FaUniversity } from "react-icons/fa";
import { hasRole } from "@/config/roles.js";
import useAuthStore from "@/features/auth/store.js";
import { useMyInstitutes } from "@/hooks/useInstitutes.js";
import { cn } from "@/lib/cn.js";
import { btn, card, focusRing, page, pageInnerNarrow } from "@/lib/ui.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { EmptyState, ErrorState, StatusBadge } from "@/components/ui/index.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { INSTITUTE_ROLE_LABELS } from "@/utils/institutes.js";
import InstituteKeyNotice from "./components/InstituteKeyNotice.jsx";

function Institutes({ institutes }) {
  return (
    <ul className="space-y-4">
      {institutes.map((institute) => (
        <li key={institute.id} className={cn(card, "space-y-4 p-4 sm:p-6")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-foreground text-balance">
                <bdi>{institute.name}</bdi>
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                Code {institute.code}
                <StatusBadge size="sm">{INSTITUTE_ROLE_LABELS[institute.role]}</StatusBadge>
              </p>
            </div>
            <Link href={`/instructor/institutes/${institute.id}`} className={cn(btn.secondary, focusRing)} aria-label={`Open ${institute.name}`}>
              Open
            </Link>
          </div>
          <InstituteKeyNotice institute={institute} />
        </li>
      ))}
    </ul>
  );
}

/** The institutes where the signed-in person works. */
export default function InstituteList() {
  const { institutes, isPending, isError, error, isFetching, refetch } = useMyInstitutes();
  const isSiteAdmin = useAuthStore((state) => hasRole(state.user?.role, "admin"));

  return (
    <div className={page}>
      <MainLandmark className={pageInnerNarrow}>
        <PageHeader title="My Institutes" description="The schools and centres where you work, each with its own students and classes." />
        {isError ? (
          <ErrorState
            title="Could not load your institutes"
            message={getErrorMessage(error)}
            onRetry={refetch}
            retrying={isFetching}
          />
        ) : isPending ? (
          <CardListSkeleton count={2} />
        ) : institutes.length === 0 ? (
          <EmptyState
            icon={FaUniversity}
            title="You do not work in an institute"
            description="An institute's owner can invite you by email. Your private assessments and students need no institute."
            action={
              isSiteAdmin && (
                <Link href="/admin/institutes" className={btn.secondary}>
                  See all institutes
                </Link>
              )
            }
          />
        ) : (
          <Institutes institutes={institutes} />
        )}
      </MainLandmark>
    </div>
  );
}
