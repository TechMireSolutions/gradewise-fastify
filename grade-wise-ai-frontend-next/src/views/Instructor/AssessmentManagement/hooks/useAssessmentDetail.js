"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import useModal from "@/hooks/useModal.js";
import useAssessmentDialogs from "./useAssessmentDialogs.js";
import useCloneAssessment from "./useCloneAssessment.js";

export default function useAssessmentDetail() {
  const { id } = useParams();
  const router = useRouter();
  const {
    currentAssessment,
    getAssessmentById,
    loading: storeLoading,
    error,
  } = useAssessmentStore();

  const { modal, showModal, closeModal } = useModal();
  const [isLoading, setIsLoading] = useState(true);
  const { cloningId, handleClone } = useCloneAssessment({ showModal, openClone: true });
  const dialogs = useAssessmentDialogs({ showModal });

  const loadAssessment = useCallback(async () => {
    setIsLoading(true);
    try {
      if (!id || isNaN(parseInt(id, 10))) {
        showModal("error", "Invalid Assessment", "Invalid assessment ID.");
        router.push("/instructor/assessments");
        return;
      }
      await getAssessmentById(parseInt(id, 10));
    } catch (err) {
      // The store keeps the message, which the page shows.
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
    isLoading: isLoading || storeLoading,
    error,
    loadAssessment,
    isCloning: Boolean(cloningId),
    handleClone: () => handleClone(id),
    dialogs,
    modal,
    closeModal,
  };
}
