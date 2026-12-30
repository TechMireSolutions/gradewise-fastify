import { create } from "zustand";
import { createStoreRequest } from "@/lib/storeRequest.js";
import { fetchAssessmentsAPI, fetchOverviewAPI } from "./api.js";

const toCount = (value) => Number.parseInt(value?.count ?? value, 10) || 0;
const toList = (response) => (Array.isArray(response.data?.data) ? response.data.data : []);
const isFinished = ({ status }) => status === "completed" || status === "graded";

const useStudentAnalyticsStore = create((set) => {
  const request = createStoreRequest(set);

  return {
    assessments: [],
    selectedAssessment: null,
    stats: { totalAssessments: 0, completedAssessments: 0, pendingAssessments: 0 },
    loading: false,
    hasLoaded: false,
    error: null,

    /** Either request may fail on its own; the dashboard shows what did load. */
    fetchStudentDashboardData: () =>
      request("Failed to load your dashboard", async () => {
        const [overviewRes, assessmentsRes] = await Promise.all([
          fetchOverviewAPI().catch(() => ({})),
          fetchAssessmentsAPI().catch(() => ({})),
        ]);
        const overview = overviewRes.data?.data ?? {};
        const assessments = toList(assessmentsRes);
        const total = toCount(overview.enrolled) || assessments.length;
        const completed = toCount(overview.completed) || assessments.filter(isFinished).length;

        return {
          assessments,
          stats: {
            totalAssessments: total,
            completedAssessments: completed,
            pendingAssessments: Math.max(0, total - completed),
          },
          hasLoaded: true,
        };
      }),

    fetchAssessments: () =>
      request("Failed to load your results", async () => ({
        assessments: toList(await fetchAssessmentsAPI()),
        hasLoaded: true,
      })),

    setSelectedAssessment: (id) => set({ selectedAssessment: id }),
  };
});

export default useStudentAnalyticsStore;
