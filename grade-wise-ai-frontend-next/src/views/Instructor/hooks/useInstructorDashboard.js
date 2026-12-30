import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import useAuthStore from "@/features/auth/store.js";
import useAssessmentStore from "@/features/assessments/store.js";
import useInstructorAnalyticsStore from "@/features/instructor-analytics/store.js";
import useModal from "@/hooks/useModal.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import useAssessmentDialogs from "../AssessmentManagement/hooks/useAssessmentDialogs.js";

export default function useInstructorDashboard() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { assessments, getInstructorAssessments } = useAssessmentStore();
  const { overview, getInstructorOverview } = useInstructorAnalyticsStore();
  const { modal, showModal, closeModal } = useModal();

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const dialogs = useAssessmentDialogs({
    showModal,
    onDeleted: () => getInstructorOverview(true),
  });

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      try {
        setIsInitialLoading(true);
        await Promise.all([
          getInstructorAssessments(),
          getInstructorOverview(),
        ]);
      } catch (error) {
        if (!isMounted) return;
        console.error("Failed to fetch dashboard data:", error);
        showModal("error", "Error", getErrorMessage(error, "Failed to fetch dashboard data."));
        if (error.response?.status === 403 || error.message === "No authentication token found") {
          router.push("/login");
        }
      } finally {
        if (isMounted) setIsInitialLoading(false);
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    user,
    assessments,
    overview,
    isInitialLoading,
    modal,
    closeModal,
    dialogs,
  };
}
