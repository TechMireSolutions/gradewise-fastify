"use client";

import { useState } from "react";
import { FaHistory } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, page, pageInner } from "@/lib/ui.js";
import ActivityList from "@/components/admin/ActivityList.jsx";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { EmptyState, ErrorState, Pagination } from "@/components/ui/index.js";
import useActivity from "@/hooks/useActivity.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const PAGE_SIZE = 50;

export default function AdminActivity() {
  const [pageNumber, setPageNumber] = useState(1);
  const { data, isPending, isError, error, isFetching, refetch } = useActivity({ page: pageNumber, limit: PAGE_SIZE });

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Administration"
          title="Activity log"
          description="Who changed accounts, AI keys and institutes, and when. Nobody can change or delete an entry."
        />
        {isError ? (
          <ErrorState title="Could not load the activity log" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />
        ) : isPending ? (
          <CardListSkeleton count={6} />
        ) : data.total === 0 ? (
          <EmptyState
            icon={FaHistory}
            title="Nothing yet"
            description="Changes to accounts, AI keys and institutes appear here from now on."
          />
        ) : (
          <div className={cn(card, "overflow-hidden")}>
            <ActivityList entries={data.entries} />
            <Pagination
              label="Activity log pages"
              page={pageNumber}
              pageSize={PAGE_SIZE}
              total={data.total}
              onPageChange={setPageNumber}
              disabled={isFetching}
            />
          </div>
        )}
      </MainLandmark>
    </div>
  );
}
