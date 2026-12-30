import { Button, Modal } from "@/components/ui/index.js";

/** `changes` is what `useUnsavedChanges` returns. */
export default function UnsavedChangesModal({ changes }) {
  return (
    <Modal
      isOpen={changes.isAsking}
      onClose={changes.stay}
      type="warning"
      title="Leave without saving?"
      message="Your changes to this assessment have not been saved. If you leave now, they will be lost."
      actions={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={changes.leave}>
            Leave without saving
          </Button>
          <Button variant="primary" onClick={changes.stay}>
            Keep editing
          </Button>
        </div>
      }
    />
  );
}
