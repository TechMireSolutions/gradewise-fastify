import PageHeader from "@/components/layout/PageHeader.jsx";

export default function InstructorHeader({ userName }) {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <PageHeader
      eyebrow={userName ? `${userName}, ${today}` : today}
      title="Dashboard"
      description="Create assessments, enroll students and review results."
    />
  );
}
