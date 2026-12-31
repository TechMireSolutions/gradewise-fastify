import UnsavedChangesModal from "@/components/assessments/UnsavedChangesModal.jsx";

/** Asks before temporary passwords that were not downloaded are lost. */
export default function UnsavedPasswordsModal({ changes }) {
  return (
    <UnsavedChangesModal
      changes={changes}
      title="Leave without the passwords?"
      message="You have not downloaded the temporary passwords, and they cannot be shown again. If you leave, you can only make new ones."
      leaveLabel="Leave anyway"
      stayLabel="Go back"
    />
  );
}
