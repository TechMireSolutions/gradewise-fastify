"use client";

import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CANDIDATES_KEY,
  enrollStudentsApi,
  fetchAllCandidatesApi,
  fetchCandidatesApi,
  undoEnrollmentsApi,
} from "@/features/assessments/api.js";
import useAssessmentStore from "@/features/assessments/store.js";
import useDebouncedCallback from "@/hooks/useDebouncedCallback.js";
import { useInstituteClasses } from "@/hooks/useInstitutes.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { DEFAULT_FILTERS, getActiveFilters, toCandidateParams } from "@/utils/studentFilters.js";
import { addStudents, getPageState, removeStudents, toggleStudent } from "@/utils/studentSelection.js";

export const PAGE_SIZE = 25;
const NO_STUDENTS = [];

/**
 * Finding, ticking and enrolling students for one assessment. Give the result to `StudentPicker`.
 * Keep it above any tabs, so the ticks survive a look at another one. `instituteId` is set for an
 * institute's assessment, whose students can be found by class.
 */
export default function useStudentPicker({ assessmentId, instituteId, onEnrollmentChange }) {
  const queryClient = useQueryClient();
  const { assessments, hasLoaded: hasAssessments, getInstructorAssessments } = useAssessmentStore();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [searchText, setSearchText] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState(() => new Map());
  const [busy, setBusy] = useState(null);
  /** What the last action did: `{ tone, message, undoIds }`. */
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    // Without them only the "Past assessment" filter is missing.
    if (!hasAssessments) getInstructorAssessments().catch(() => {});
  }, [hasAssessments, getInstructorAssessments]);

  const { classes } = useInstituteClasses(instituteId);

  const params = useMemo(() => toCandidateParams(filters), [filters]);
  const query = useQuery({
    queryKey: [CANDIDATES_KEY, String(assessmentId), params, sort, page],
    queryFn: async () =>
      (await fetchCandidatesApi(assessmentId, { ...params, sort, page, limit: PAGE_SIZE })).data.data,
    placeholderData: keepPreviousData,
    staleTime: 0,
    enabled: Boolean(assessmentId),
  });
  const students = Array.isArray(query.data?.students) ? query.data.students : NO_STUDENTS;

  const applyFilters = (change) => {
    setFilters((current) => ({ ...current, ...change }));
    setPage(1);
  };
  const searchLater = useDebouncedCallback((search) => applyFilters({ search }));
  const changeFilters = (change) => {
    if ("search" in change) {
      searchLater.cancel();
      setSearchText(change.search);
    }
    applyFilters(change);
  };

  const run = async (action, work, fallback) => {
    setBusy(action);
    setNotice(null);
    try {
      await work();
    } catch (error) {
      setNotice({ tone: "danger", message: getErrorMessage(error, fallback) });
    } finally {
      setBusy(null);
    }
  };
  const refresh = () => {
    setPage(1);
    onEnrollmentChange?.();
    return queryClient.invalidateQueries({ queryKey: [CANDIDATES_KEY] });
  };
  /** The chosen class is kept with the enrollment, so that results by class stay right later. */
  const enrollAll = async (studentIds) => {
    const { data } = (await enrollStudentsApi(assessmentId, studentIds, filters.classId)).data;
    setNotice(describeEnrollment(data));
    await refresh();
  };

  return {
    filters,
    searchText,
    changeSearch: (text) => {
      setSearchText(text);
      searchLater.run(text);
    },
    changeFilters,
    clearFilters: () => changeFilters(DEFAULT_FILTERS),
    activeFilters: getActiveFilters(filters, assessments, classes),
    isForInstitute: Boolean(instituteId),
    classes,
    otherAssessments: assessments.filter(({ id }) => String(id) !== String(assessmentId)),
    /** Every student of the chosen class who is not enrolled yet, whatever is ticked. */
    enrollClass: () =>
      run(
        "enrollClass",
        async () => {
          const all = (await fetchAllCandidatesApi(assessmentId, { classId: filters.classId })).data.data;
          if (all.length === 0) {
            setNotice({ tone: "info", message: "Everyone in this class is enrolled already." });
            return;
          }
          await enrollAll(all.map(({ id }) => id));
        },
        "The class could not be enrolled. Please try again."
      ),
    sort,
    changeSort: (value) => {
      setSort(value);
      setPage(1);
    },
    page,
    setPage,
    students,
    total: query.data?.total ?? 0,
    selectable: query.data?.selectable ?? 0,
    isLoading: query.isPending,
    isUpdating: query.isFetching,
    error: query.isError ? getErrorMessage(query.error, "The students could not be loaded.") : "",
    retry: query.refetch,
    selection,
    pageState: getPageState(selection, students),
    toggle: (student) => setSelection((current) => toggleStudent(current, student)),
    togglePage: (isTicked) =>
      setSelection((current) => (isTicked ? addStudents : removeStudents)(current, students)),
    clearSelection: () => setSelection(new Map()),
    busy,
    notice,
    dismissNotice: () => setNotice(null),
    selectAll: () =>
      run(
        "select",
        async () => {
          const all = (await fetchAllCandidatesApi(assessmentId, { ...params, status: undefined })).data.data;
          setSelection((current) => addStudents(current, all));
        },
        "The students could not be selected."
      ),
    enroll: () =>
      run(
        "enroll",
        async () => {
          await enrollAll([...selection.keys()]);
          setSelection(new Map());
        },
        "The students could not be enrolled. Your selection is kept, so you can try again."
      ),
    undo: () =>
      run(
        "undo",
        async () => {
          const { data } = (await undoEnrollmentsApi(assessmentId, notice.undoIds)).data;
          setNotice(describeUndo(data));
          await refresh();
        },
        "The enrollment could not be undone. You can remove students from the enrolled list."
      ),
  };
}

const countStudents = (count) => `${count} ${count === 1 ? "student" : "students"}`;

function describeEnrollment({ enrolledIds, alreadyEnrolled, unavailable }) {
  const parts = [
    `${countStudents(enrolledIds.length)} enrolled.`,
    alreadyEnrolled > 0 && `${countStudents(alreadyEnrolled)} skipped: already enrolled.`,
    unavailable > 0 && `${countStudents(unavailable)} skipped: you cannot enroll them here.`,
  ];
  return {
    tone: enrolledIds.length > 0 ? "success" : "warning",
    message: parts.filter(Boolean).join(" "),
    undoIds: enrolledIds,
  };
}

function describeUndo({ removed, keptStarted }) {
  const kept = keptStarted > 0 ? ` ${countStudents(keptStarted)} stayed enrolled, having started the exam.` : "";
  return { tone: "info", message: `Enrollment undone for ${countStudents(removed)}.${kept}` };
}
