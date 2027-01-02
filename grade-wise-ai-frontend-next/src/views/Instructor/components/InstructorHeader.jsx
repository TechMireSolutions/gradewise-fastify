import PageHeader from "@/components/layout/PageHeader.jsx";
import { CreateAssessmentLink } from "../AssessmentManagement/components/AssessmentListing.jsx";

export default function InstructorHeader() {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <PageHeader
      eyebrow={today}
      title="Dashboard"
      description="Create assessments, enroll students and review results."
    >
      <CreateAssessmentLink />
    </PageHeader>
  );
}
