import Modal from "@/components/ui/Modal.jsx";

/** Confirmation for the `useUnenrollStudent` hook. */
export default function UnenrollStudentModal({ unenroll }) {
  return (
    <Modal
      isOpen={unenroll.isOpen}
      onClose={unenroll.cancel}
      onConfirm={unenroll.confirm}
      loading={unenroll.isRemoving}
      type="warning"
      title="Remove student?"
      message={`${unenroll.student?.name || "This student"} will no longer be able to take this assessment. Results they already have are kept, and you can enroll them again later.`}
      confirmText="Remove student"
    />
  );
}
