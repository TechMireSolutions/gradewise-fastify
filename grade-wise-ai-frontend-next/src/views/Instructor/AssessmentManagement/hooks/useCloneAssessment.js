import { useState } from "react";
import { useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";

/** Clones an assessment. With `openClone`, the copy's edit page opens afterwards. */
export default function useCloneAssessment({ showModal, openClone = false }) {
  const router = useRouter();
  const cloneAssessment = useAssessmentStore((s) => s.cloneAssessment);
  const [cloningId, setCloningId] = useState(null);

  const handleClone = async (assessmentId) => {
    if (!assessmentId || cloningId) return;
    setCloningId(assessmentId);
    try {
      const cloned = await cloneAssessment(assessmentId);
      if (!cloned?.id) return;
      if (openClone) {
        showModal("success", "Success", "Assessment cloned successfully. Redirecting to new draft...");
        setTimeout(() => router.push(`/instructor/assessments/${cloned.id}/edit`), 1000);
      } else {
        showModal("success", "Success", "Assessment cloned successfully!");
      }
    } catch (err) {
      showModal("error", "Cloning Failed", err.message || "Failed to clone assessment.");
    } finally {
      setCloningId(null);
    }
  };

  return { cloningId, handleClone };
}
