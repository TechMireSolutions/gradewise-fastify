"use client";

import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CANDIDATES_KEY } from "@/features/assessments/api.js";
import useAssessmentStore from "@/features/assessments/store.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/**
 * Asks before removing a student from an assessment. Pass the result to
 * `UnenrollStudentModal`, and call `request(student)` from the Remove button.
 */
export default function useUnenrollStudent({ assessmentId, showModal }) {
  const unenrollStudent = useAssessmentStore((state) => state.unenrollStudent);
  const queryClient = useQueryClient();
  const [student, setStudent] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const request = useCallback((target) => {
    setStudent(target);
    setIsOpen(true);
  }, []);

  const cancel = () => {
    if (!isRemoving) setIsOpen(false);
  };

  const confirm = async () => {
    if (!student?.id || !assessmentId) return;
    setIsRemoving(true);
    try {
      await unenrollStudent(assessmentId, student.id);
      queryClient.invalidateQueries({ queryKey: [CANDIDATES_KEY] });
      showModal("success", "Student Removed", `${student.name || "The student"} is no longer enrolled.`);
    } catch (err) {
      showModal("error", "Could Not Remove Student", getErrorMessage(err, "Please try again."));
    } finally {
      setIsOpen(false);
      setIsRemoving(false);
    }
  };

  // The student stays set while the dialog closes, so its text does not change on the way out.
  return { student, isOpen, isRemoving, request, cancel, confirm };
}
