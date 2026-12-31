import { useState } from "react";
import { useRouter } from "next/navigation";
import { enrollMyselfApi } from "@/features/assessments/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** Enrolls the signed-in instructor or admin in an exam they manage, then opens its start page. */
export default function useTakeExamMyself({ assessmentId, showModal }) {
  const router = useRouter();
  const [isOpening, setIsOpening] = useState(false);

  const takeExam = async () => {
    setIsOpening(true);
    try {
      await enrollMyselfApi(assessmentId);
      router.push(`/student/assessments/${assessmentId}/take`);
    } catch (err) {
      setIsOpening(false);
      showModal("error", "Could Not Open the Exam", getErrorMessage(err, "Please try again."));
    }
  };

  return { isOpening, takeExam };
}
