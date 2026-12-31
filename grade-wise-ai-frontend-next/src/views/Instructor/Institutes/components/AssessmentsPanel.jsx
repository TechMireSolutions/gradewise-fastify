"use client";

import AssessmentListing, { CreateAssessmentLink } from "../../AssessmentManagement/components/AssessmentListing.jsx";

/** The institute's assessments: all of them for its owner and admins, their own for teachers. */
export default function AssessmentsPanel({ institute }) {
  const { id, canManage, canCreateAssessments } = institute;
  const createLink = canCreateAssessments && (
    <CreateAssessmentLink href={`/instructor/assessments/create?institute=${id}`} />
  );
  return (
    <>
      {createLink && <div className="mb-4 flex justify-end">{createLink}</div>}
      <AssessmentListing
        params={{ scope: "institute", instituteId: id }}
        showOwner={canManage}
        showInstitute={false}
        emptyText={
          canManage
            ? "This institute has no assessments yet."
            : canCreateAssessments
              ? "You have not created an assessment for this institute yet."
              : "You have no assessments here. In this institute, the owner and admins create them."
        }
        createLink={createLink}
      />
    </>
  );
}
