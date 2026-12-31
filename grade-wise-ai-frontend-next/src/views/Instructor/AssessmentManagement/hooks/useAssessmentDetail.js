"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import useAssessmentStore from "@/features/assessments/store.js";
import useModal from "@/hooks/useModal.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import useAssessmentDialogs from "./useAssessmentDialogs.js";
import useCloneAssessment from "./useCloneAssessment.js";
import useTakeExamMyself from "./useTakeExamMyself.js";

export default function useAssessmentDetail() {
  const { id } = useParams();
  const router = useRouter();
  const { currentAssessment, getAssessmentById } = useAssessmentStore();

  const { modal, showModal, closeModal } = useModal();
  // Kept here because the store's own flags also change for cloning and deleting.
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const { cloningId, handleClone } = useCloneAssessment({ showModal, openClone: true });
  const takeMyself = useTakeExamMyself({ assessmentId: id, showModal });
  const dialogs = useAssessmentDialogs({
    showModal,
    announceDeleted: () => {
      toast.success("Assessment deleted.");
      router.replace("/instructor/assessments");
    },
  });

  const loadAssessment = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (!id || isNaN(parseInt(id, 10))) {
        showModal("error", "Invalid Assessment", "Invalid assessment ID.");
        router.push("/instructor/assessments");
        return;
      }
      await getAssessmentById(parseInt(id, 10));
    } catch (err) {
      setError(getErrorMessage(err, "The assessment could not be loaded."));
      if (err.response?.status === 404) router.push("/instructor/assessments");
    } finally {
      setIsLoading(false);
    }
  }, [id, getAssessmentById, router, showModal]);

  useEffect(() => {
    loadAssessment();
  }, [loadAssessment]);

  return {
    currentAssessment,
    isLoading,
    error,
    loadAssessment,
    isCloning: Boolean(cloningId),
    handleClone: () => handleClone(id),
    takeMyself,
    dialogs,
    modal,
    closeModal,
  };
}
