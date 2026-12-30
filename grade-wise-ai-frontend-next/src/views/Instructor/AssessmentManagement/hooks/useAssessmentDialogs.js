import { useState } from "react";
import useAssessmentStore from "@/features/assessments/store.js";

/** State for the physical paper and delete dialogs. Render them with `AssessmentDialogs`. */
export default function useAssessmentDialogs({ showModal, onDeleted } = {}) {
  const deleteAssessment = useAssessmentStore((s) => s.deleteAssessment);
  const [paperTarget, setPaperTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteAssessment(deleteTarget.id);
      await onDeleted?.();
      setDeleteTarget(null);
      showModal("success", "Deleted!", "Assessment removed successfully");
    } catch {
      showModal("error", "Error", "Failed to delete assessment");
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    paperTarget,
    openPaper: setPaperTarget,
    closePaper: () => setPaperTarget(null),
    deleteTarget,
    requestDelete: setDeleteTarget,
    cancelDelete: () => {
      if (!isDeleting) setDeleteTarget(null);
    },
    confirmDelete,
    isDeleting,
  };
}
