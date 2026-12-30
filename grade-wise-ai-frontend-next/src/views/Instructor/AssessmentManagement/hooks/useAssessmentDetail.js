"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import useModal from "@/hooks/useModal.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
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

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        if (!id || isNaN(parseInt(id, 10))) {
          showModal("error", "Invalid Assessment", "Invalid assessment ID.");
          router.push("/instructor/assessments");
          return;
        }
        await getAssessmentById(parseInt(id, 10));
      } catch (err) {
        const msg = getErrorMessage(err, "Failed to load assessment");
        showModal("error", "Error", msg);
        if (err.response?.status === 404) router.push("/instructor/assessments");
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [id, getAssessmentById, router, showModal]);

  return {
    currentAssessment,
    isLoading: isLoading || storeLoading,
    error,
    isCloning: Boolean(cloningId),
    handleClone: () => handleClone(id),
    dialogs,
    modal,
    closeModal,
  };
}
