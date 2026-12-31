import { create } from "zustand";
import { createStoreRequest } from "@/lib/storeRequest.js";
import { withLocalTimes } from "@/utils/examWindow.js";
import { fetchAssessmentsAPI } from "./api.js";

const useStudentAnalyticsStore = create((set) => {
  const request = createStoreRequest(set);

  return {
    /** Every assessment the student is enrolled in, finished or not. */
    assessments: [],
    loading: false,
    hasLoaded: false,
    error: null,

    /** Failures are kept in `error`, for the page to show with a retry. */
    fetchAssessments: () =>
      request("Your assessments could not be loaded.", async () => {
        const list = (await fetchAssessmentsAPI()).data?.data;
        return { assessments: withLocalTimes(Array.isArray(list) ? list : []), hasLoaded: true };
      }).catch(() => {}),
  };
});

export default useStudentAnalyticsStore;
