"use client";

import Link from "next/link";
import { FaLayerGroup } from "react-icons/fa";
import { btn, page, pageInner } from "@/lib/ui.js";
import useAssessmentScope from "@/features/assessments/scopeStore.js";
import PageHeader from "@/components/layout/PageHeader.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import AssessmentListing, { CreateAssessmentLink } from "./components/AssessmentListing.jsx";
import AssessmentScopeSwitch from "./components/AssessmentScopeSwitch.jsx";

const EMPTY_TEXT = {
  mine: "You haven't created any assessments yet. Click 'Create Assessment' to get started.",
  all: "No instructor has created an assessment yet.",
};

export default function AssessmentList() {
  const { scope, params } = useAssessmentScope();

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Assessments"
          description="Create assessments, enroll students and follow their progress."
        >
          <Link href="/instructor/exams" className={btn.secondary}>
            <FaLayerGroup aria-hidden="true" />
            Exams with several subjects
          </Link>
          <CreateAssessmentLink />
        </PageHeader>

        <AssessmentScopeSwitch className="mb-4" />
        <AssessmentListing
          params={params}
          showOwner={scope !== "mine"}
          emptyText={EMPTY_TEXT[scope] ?? "This institute has no assessments yet."}
          createLink={<CreateAssessmentLink />}
        />
      </MainLandmark>
    </div>
  );
}
