import { useEffect } from "react";
import useAssessmentStore from "@/features/assessments/store.js";

const hasBlocks = (assessment) => assessment?.question_blocks?.length > 0;

/** The assessment with its question blocks, which lists leave out and this loads. */
export default function usePaperAssessment(assessment, assessmentId) {
  const getAssessmentById = useAssessmentStore((state) => state.getAssessmentById);
  const current = useAssessmentStore((state) => state.currentAssessment);
  const needsBlocks = !hasBlocks(assessment);

  useEffect(() => {
    if (!needsBlocks) return;
    getAssessmentById(assessmentId).catch((err) => {
      console.warn("[PhysicalPaperModal] Failed to fetch assessment details:", err);
    });
  }, [needsBlocks, assessmentId, getAssessmentById]);

  const isLoaded = current?.id === Number(assessmentId) && hasBlocks(current);
  return needsBlocks && isLoaded ? current : assessment;
}
