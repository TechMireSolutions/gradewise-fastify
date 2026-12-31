"use client";

import Link from "next/link";
import { FaPlus } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { btn, focusRing } from "@/lib/ui.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import { Button, EmptyState, ErrorState } from "@/components/ui/index.js";
import useAssessmentList from "../hooks/useAssessmentList.js";
import AssessmentDialogs from "./AssessmentDialogs.jsx";
import AssessmentGrid from "./AssessmentGrid.jsx";
import AssessmentSearchControls from "./AssessmentSearchControls.jsx";
import AssessmentTable from "./AssessmentTable.jsx";

export function CreateAssessmentLink({ href = "/instructor/assessments/create" }) {
  return (
    <Link href={href} className={cn(btn.primary, "shrink-0", focusRing)}>
      <FaPlus aria-hidden="true" />
      <span>Create Assessment</span>
    </Link>
  );
}

/**
 * Assessments with search, table or cards, and their actions. `params` choose whose, as for
 * `useAssessmentList`. `createLink` is shown when there are none.
 */
export default function AssessmentListing({ params, showOwner = false, showInstitute = true, emptyText, createLink }) {
  const list = useAssessmentList(params);
  const { filteredAssessments, loadError, searchTerm, setSearchTerm, viewMode, dialogs } = list;
  const shared = {
    assessments: filteredAssessments,
    showOwner,
    showInstitute,
    cloningId: list.cloningId,
    onClone: list.handleClone,
    onOpenPaper: dialogs.openPaper,
    onRequestDelete: dialogs.requestDelete,
  };

  return (
    <>
      <AssessmentSearchControls
        searchTerm={searchTerm}
        onSearchChange={(e) => setSearchTerm(e.target.value)}
        viewMode={viewMode}
        onViewModeChange={list.setViewMode}
        placeholder={showOwner ? "Search by title or instructor..." : undefined}
      />

      {loadError ? (
        <ErrorState
          title={showOwner ? "Could not load the assessments" : "Could not load your assessments"}
          message={loadError}
          onRetry={list.loadAssessments}
          retrying={list.loading}
        />
      ) : list.isFirstLoad ? (
        <CardListSkeleton count={3} />
      ) : filteredAssessments.length === 0 ? (
        <EmptyState
          title="No Assessments Found"
          description={searchTerm ? "No assessments match your search criteria. Try a different query." : emptyText}
          action={
            searchTerm ? (
              <Button variant="secondary" onClick={() => setSearchTerm("")}>
                Clear Search
              </Button>
            ) : (
              createLink
            )
          }
        />
      ) : (
        <>
          {/* Mobile & Tablet always show cards so actions stay accessible without horizontal scrolling */}
          <div className="lg:hidden">
            <AssessmentGrid {...shared} />
          </div>
          {/* Desktop honors the Table / Grid switcher */}
          <div className="hidden lg:block">
            {viewMode === "table" ? <AssessmentTable {...shared} /> : <AssessmentGrid {...shared} />}
          </div>
        </>
      )}

      <AssessmentDialogs dialogs={dialogs} modal={list.modal} onCloseModal={list.closeModal} />
    </>
  );
}
