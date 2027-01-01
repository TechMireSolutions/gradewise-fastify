"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import useStudentAnalyticsStore from "@/features/student-analytics/store.js";
import { fetchRecommendationsAPI } from "@/features/student-analytics/api.js";
import { getSubmissionDetailsApi } from "@/features/student-assessment/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { scrollToElement } from "@/utils/scrollToElement.js";
import { canSeeResults, getResultsPath } from "@/utils/studentAssessments.js";

const GRADING_POLL_MS = 10_000;

/** The attempt shown is the one in the page address, so results can be linked to. */
export default function useStudentAnalytics() {
  const router = useRouter();
  const attemptId = Number(useSearchParams().get("attempt")) || null;
  const resultsRef = useRef(null);
  const { assessments, loading, hasLoaded, error, fetchAssessments } = useStudentAnalyticsStore();

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  const details = useQuery({
    queryKey: ["submission", attemptId],
    queryFn: async () => (await getSubmissionDetailsApi(attemptId)).data.data,
    enabled: attemptId !== null,
    // Written answers are graded after submitting, so the score can still change.
    refetchInterval: (query) => (query.state.data?.pendingGradingCount > 0 ? GRADING_POLL_MS : false),
  });

  const recommendations = useQuery({
    queryKey: ["student-recommendations"],
    queryFn: async () => (await fetchRecommendationsAPI()).data.data ?? [],
  });

  useEffect(() => {
    if (attemptId) scrollToElement(resultsRef);
  }, [attemptId]);

  // The submission has no title of its own; the list item does.
  const title = assessments.find((item) => item.attemptId === attemptId)?.title;

  return {
    completed: assessments.filter(canSeeResults),
    listLoading: !hasLoaded && !error,
    listError: hasLoaded ? null : error,
    listRetrying: loading,
    retryList: fetchAssessments,
    attemptId,
    details: details.data ? { title, ...details.data } : null,
    detailsError: details.isError && !details.data
      ? getErrorMessage(details.error, "Your results could not be loaded.")
      : null,
    detailsRetrying: details.isFetching,
    retryDetails: details.refetch,
    recommendations: recommendations.data ?? [],
    selectAttempt: (id) => router.push(getResultsPath(id), { scroll: false }),
    resultsRef,
  };
}
