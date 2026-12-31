import PageHeader from "@/components/layout/PageHeader.jsx";

export default function StudentHeader({ userName }) {
  return (
    <PageHeader
      eyebrow={userName}
      title="Dashboard"
      description="Take your assessments and see your results."
    />
  );
}
