import { Button, Modal } from "@/components/ui/index.js";

/** `changes` is what `useUnsavedChanges` returns. The texts default to those for editing an assessment. */
export default function UnsavedChangesModal({
  changes,
  title = "Leave without saving?",
  message = "Your changes to this assessment have not been saved. If you leave now, they will be lost.",
  leaveLabel = "Leave without saving",
  stayLabel = "Keep editing",
}) {
  return (
    <Modal
      isOpen={changes.isAsking}
      onClose={changes.stay}
      type="warning"
      title={title}
      message={message}
      actions={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={changes.leave}>
            {leaveLabel}
          </Button>
          <Button variant="primary" onClick={changes.stay}>
            {stayLabel}
          </Button>
        </div>
      }
    />
  );
}
