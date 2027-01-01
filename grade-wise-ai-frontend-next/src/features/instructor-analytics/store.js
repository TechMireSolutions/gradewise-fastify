import { create } from "zustand";
import toast from "react-hot-toast";
import { createSectionLoader, createStoreRequest, idleSections } from "@/lib/storeRequest.js";
import {
  fetchInstructorAssessmentsAPI,
  fetchAssessmentStudentsAPI,
  fetchStudentQuestionsAPI,
  fetchInstructorOverviewAPI,
  changeMarkAPI,
  confirmMarkAPI,
  fetchReviewsAPI,
} from "./api.js";

/** One student's answers with the details of their report: `{ attemptId, questions, language, report, canChangeMarks }`. */
async function loadStudentAnswers(assessmentId, studentId) {
  const payload = (await fetchStudentQuestionsAPI(assessmentId, studentId)).data.data;
  return {
    attemptId: payload?.attemptId ?? null,
    questions: payload?.questions ?? [],
    passages: payload?.passages ?? [],
    language: payload?.language,
    report: payload?.report ?? null,
    canChangeMarks: payload?.canChangeMarks === true,
  };
}

const NO_REVIEWS = { total: 0, isHolding: false, refusal: null, answers: [] };

const NO_ANSWERS = { attemptId: null, questions: [], passages: [], language: undefined, report: null, canChangeMarks: false };

const useInstructorAnalyticsStore = create((set, get) => {
  const request = createStoreRequest(set);
  const { load, cancel } = createSectionLoader(set);
  const onError = (message) => toast.error(message);

  /** Reads the figures again that follow from a mark. */
  const refreshResults = async () => {
    const { selectedAssessmentId, selectedStudentId } = get();
    const [answers, students, reviews] = await Promise.all([
      selectedStudentId === null ? NO_ANSWERS : loadStudentAnswers(selectedAssessmentId, selectedStudentId),
      fetchAssessmentStudentsAPI(selectedAssessmentId),
      fetchReviewsAPI(selectedAssessmentId),
    ]);
    const now = get();
    if (now.selectedAssessmentId !== selectedAssessmentId) return;
    const toReview = reviews.data.data ?? NO_REVIEWS;
    set({
      students: students.data.data || [],
      reviews: toReview,
      assessments: now.assessments.map((item) => (item.id === selectedAssessmentId ? { ...item, toReview: toReview.total } : item)),
      ...(now.selectedStudentId === selectedStudentId && { studentAnswers: answers }),
    });
  };

  /** Rejects only when nothing was saved. */
  const saveMark = async (save, message) => {
    try {
      await save();
    } catch (error) {
      // A colleague was faster, so what is on screen is out of date.
      if (error.response?.status === 409) await refreshResults().catch(() => {});
      throw error;
    }
    try {
      await refreshResults();
      toast.success(message);
    } catch {
      toast.error("The mark was saved, but the page could not be updated. Reload it to see the new result.");
    }
  };

  return {
    overview: {
      assessments: 0,
      executedAssessments: 0,
      totalStudents: 0,
      completedAttempts: 0,
    },
    loading: false,
    hasLoaded: false,
    error: null,
    /** Loading and error of each part of the analytics page. */
    sections: idleSections(["assessments", "students", "answers", "reviews"]),
    assessmentsLoaded: false,
    /** Whose assessments the list holds, as in `useAssessmentScope`. */
    assessmentsScope: "mine",
    assessments: [],
    students: [],
    studentAnswers: NO_ANSWERS,
    /** The long answers that wait for a teacher. */
    reviews: NO_REVIEWS,
    selectedAssessmentId: null,
    selectedStudentId: null,

    getInstructorOverview: (silent = false) =>
      request("Failed to fetch overview", async () => {
        const data = (await fetchInstructorOverviewAPI()).data.data || {};
        return {
          overview: {
            assessments: data.totalAssessments ?? 0,
            executedAssessments: data.executedAssessments ?? 0,
            totalStudents: data.totalStudents ?? 0,
            completedAttempts: data.completedAttempts ?? 0,
          },
          hasLoaded: true,
          result: data,
        };
      }, { silent, onError }),

    fetchAssessments: ({ scope, params }) =>
      load("assessments", "The assessments could not be loaded.", async () => {
        const res = await fetchInstructorAssessmentsAPI(params);
        return { assessments: res.data.data || [], assessmentsLoaded: true };
      }, get().assessmentsScope === scope ? {} : { assessmentsScope: scope, assessments: [], assessmentsLoaded: false }),

    fetchAssessmentStudents: (assessmentId) => {
      cancel("answers");
      return load("students", "Student results could not be loaded.", async () => {
        const res = await fetchAssessmentStudentsAPI(assessmentId);
        return { students: res.data.data || [] };
      }, { students: [], studentAnswers: NO_ANSWERS, selectedAssessmentId: assessmentId, selectedStudentId: null });
    },

    fetchReviews: (assessmentId) =>
      load("reviews", "The answers to review could not be loaded.", async () => ({
        reviews: (await fetchReviewsAPI(assessmentId)).data.data ?? NO_REVIEWS,
      }), { reviews: NO_REVIEWS }),

    fetchStudentQuestions: (assessmentId, studentId) =>
      load("answers", "The answers could not be loaded.", async () => ({
        studentAnswers: await loadStudentAnswers(assessmentId, studentId),
      }), { studentAnswers: NO_ANSWERS, selectedStudentId: studentId }),

    /** Saves a mark given by hand. */
    changeMark: (attemptId, questionId, mark) => saveMark(() => changeMarkAPI(attemptId, questionId, mark), "Mark saved."),

    /** Keeps the mark of the AI. */
    confirmMark: (attemptId, questionId) => saveMark(() => confirmMarkAPI(attemptId, questionId), "Mark confirmed."),

    /** For a download: leaves the answers that are open on the page as they are. */
    getStudentAnswers: loadStudentAnswers,
  };
});

export default useInstructorAnalyticsStore;
