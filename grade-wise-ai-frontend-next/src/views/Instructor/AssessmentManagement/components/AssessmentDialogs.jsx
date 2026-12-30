import NoticeModal from "@/components/ui/NoticeModal.jsx";
import { PhysicalPaperModal } from "@/components/paper/index.js";
import AssessmentDeleteModal from "./AssessmentDeleteModal.jsx";

/** Paper, delete and notice dialogs for any screen that lists or shows assessments. */
export default function AssessmentDialogs({ dialogs, modal, onCloseModal }) {
  const { paperTarget, deleteTarget } = dialogs;

  return (
    <>
      {paperTarget && (
        <PhysicalPaperModal
          isOpen
          onClose={dialogs.closePaper}
          assessmentId={paperTarget.id}
          assessmentTitle={paperTarget.title}
          assessment={paperTarget}
        />
      )}

      <AssessmentDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget?.title}
        onClose={dialogs.cancelDelete}
        onConfirm={dialogs.confirmDelete}
        isDeleting={dialogs.isDeleting}
      />

      <NoticeModal modal={modal} onClose={onCloseModal} />
    </>
  );
}
