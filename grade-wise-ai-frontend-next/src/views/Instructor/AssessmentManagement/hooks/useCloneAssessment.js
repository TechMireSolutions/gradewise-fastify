import { useState } from "react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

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
        toast.success("Assessment cloned. You are now editing the copy.");
        router.push(`/instructor/assessments/${cloned.id}/edit`);
      } else {
        showModal("success", "Success", "Assessment cloned successfully!");
      }
    } catch (err) {
      showModal("error", "Cloning Failed", getErrorMessage(err, "The assessment could not be cloned."));
    } finally {
      setCloningId(null);
    }
  };

  return { cloningId, handleClone };
}
