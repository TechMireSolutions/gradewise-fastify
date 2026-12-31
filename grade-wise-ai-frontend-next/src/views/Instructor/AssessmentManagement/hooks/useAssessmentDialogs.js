import { useState } from "react";
import useAssessmentStore from "@/features/assessments/store.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/**
 * State for the physical paper and delete dialogs. Render them with `AssessmentDialogs`.
 * `onDeleted` refreshes other data after a delete; `announceDeleted` replaces the success message.
 */
export default function useAssessmentDialogs({
  showModal,
  onDeleted,
  announceDeleted = () => showModal("success", "Deleted!", "Assessment removed successfully"),
}) {
  const deleteAssessment = useAssessmentStore((s) => s.deleteAssessment);
  const [paperTarget, setPaperTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteAssessment(deleteTarget.id);
      setDeleteTarget(null);
      announceDeleted();
      onDeleted?.();
    } catch (err) {
      setDeleteTarget(null);
      showModal("error", "Could Not Delete", getErrorMessage(err, "Failed to delete assessment"));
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
