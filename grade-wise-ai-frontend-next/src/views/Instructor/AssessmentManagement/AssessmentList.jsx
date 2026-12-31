"use client";

import { cn } from "@/lib/cn.js";
import {
  btn,
  focusRing,
  page,
  pageInner,
} from "@/lib/ui.js";
import Link from "next/link";
import { EmptyState, ErrorState, PageLoader, Button } from "@/components/ui/index.js";
import { FaPlus, FaClipboardList } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import useAssessmentList from "./hooks/useAssessmentList.js";
import AssessmentSearchControls from "./components/AssessmentSearchControls.jsx";
import AssessmentScopeSwitch from "./components/AssessmentScopeSwitch.jsx";
import AssessmentTable from "./components/AssessmentTable.jsx";
import AssessmentGrid from "./components/AssessmentGrid.jsx";
import AssessmentDialogs from "./components/AssessmentDialogs.jsx";

export default function AssessmentList() {
  const {
    filteredAssessments,
    showsAll,
    isFirstLoad,
    loading,
    loadError,
    loadAssessments,
    searchTerm,
    setSearchTerm,
    viewMode,
    setViewMode,
    cloningId,
    handleClone,
    dialogs,
    modal,
    closeModal,
  } = useAssessmentList();

  if (isFirstLoad && !showsAll && !loadError) {
    return <PageLoader message="Loading assessments..." />;
  }

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Assessments"
          description="Create assessments, enroll students and follow their progress."
          icon={FaClipboardList}
        >
          <Link
            href="/instructor/assessments/create"
            className={cn(btn.primary, "shrink-0", focusRing)}
          >
            <FaPlus aria-hidden="true" />
            <span>Create Assessment</span>
          </Link>
        </PageHeader>

        <AssessmentScopeSwitch className="mb-4" />

        {/* Search & View Controls */}
        <AssessmentSearchControls
          searchTerm={searchTerm}
          onSearchChange={(e) => setSearchTerm(e.target.value)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          placeholder={showsAll ? "Search by title or instructor..." : undefined}
        />

        {/* Content Listing */}
        {loadError ? (
          <ErrorState title={showsAll ? "Could not load the assessments" : "Could not load your assessments"} message={loadError} onRetry={loadAssessments} retrying={loading} />
        ) : isFirstLoad ? (
          <CardListSkeleton count={3} />
        ) : filteredAssessments.length === 0 ? (
          <EmptyState
            title="No Assessments Found"
            description={
              searchTerm
                ? "No assessments match your search criteria. Try a different query."
                : showsAll
                ? "No instructor has created an assessment yet."
                : "You haven't created any assessments yet. Click 'Create Assessment' to get started."
            }
            action={
              searchTerm ? (
                <Button variant="secondary" onClick={() => setSearchTerm("")}>
                  Clear Search
                </Button>
              ) : (
                <Link
                  href="/instructor/assessments/create"
                  className={cn(btn.primary, focusRing)}
                >
                  <FaPlus aria-hidden="true" />
                  <span>Create Assessment</span>
                </Link>
              )
            }
          />
        ) : (
          <>
            {/* Mobile & Tablet always show cards so actions stay accessible without horizontal scrolling */}
            <div className="lg:hidden">
              <AssessmentGrid
                assessments={filteredAssessments}
                showOwner={showsAll}
                cloningId={cloningId}
                onClone={handleClone}
                onOpenPaper={dialogs.openPaper}
                onRequestDelete={dialogs.requestDelete}
              />
            </div>

            {/* Desktop honors the Table / Grid switcher */}
            <div className="hidden lg:block">
              {viewMode === "table" ? (
                <AssessmentTable
                  assessments={filteredAssessments}
                showOwner={showsAll}
                  cloningId={cloningId}
                  onClone={handleClone}
                  onOpenPaper={dialogs.openPaper}
                  onRequestDelete={dialogs.requestDelete}
                />
              ) : (
                <AssessmentGrid
                  assessments={filteredAssessments}
                showOwner={showsAll}
                  cloningId={cloningId}
                  onClone={handleClone}
                  onOpenPaper={dialogs.openPaper}
                  onRequestDelete={dialogs.requestDelete}
                />
              )}
            </div>
          </>
        )}
      </MainLandmark>

      <AssessmentDialogs dialogs={dialogs} modal={modal} onCloseModal={closeModal} />
    </div>
  );
}
