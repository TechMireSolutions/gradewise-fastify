import { useRouter } from "next/navigation";
import { FiEye, FiList, FiPlusCircle, FiUsers } from "react-icons/fi";
import { Button, Modal } from "@/components/ui/index.js";

/** What to do next with the assessment that was just created. `canStart` is false when the AI has nothing to read. */
export default function AssessmentCreatedModal({ assessment, onCreateAnother }) {
  const router = useRouter();
  const goTo = (path = "") => () => router.push(`/instructor/assessments${path}`);
  const id = assessment?.id;
  const buttons = [
    { label: "Create Another", icon: FiPlusCircle, onClick: onCreateAnother },
    { label: "All Assessments", icon: FiList, onClick: goTo() },
    ...(id
      ? [
          { label: "Enroll Students", icon: FiUsers, onClick: goTo(`/${id}/enroll`) },
          { label: "Preview Questions", icon: FiEye, onClick: goTo(`/${id}/preview?tab=questions`), variant: "primary" },
        ]
      : []),
  ];

  return (
    <Modal
      isOpen={Boolean(assessment)}
      onClose={goTo()}
      type="success"
      title="Assessment created"
      message={`“${assessment?.title}” is saved. ${
        assessment?.canStart === false
          ? "Students cannot start it yet, because no link can be read. Edit it to change the link or add AI instructions."
          : "Look at sample questions first, then enroll students."
      }`}
      actions={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          {buttons.map(({ label, icon: Icon, onClick, variant = "secondary" }) => (
            <Button key={label} type="button" size="sm" variant={variant} onClick={onClick}>
              <Icon aria-hidden="true" />
              {label}
            </Button>
          ))}
        </div>
      }
    />
  );
}
