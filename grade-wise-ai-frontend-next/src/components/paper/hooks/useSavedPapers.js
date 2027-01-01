import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useState } from "react";
import { createPaperApi, deletePaperApi, fetchPaperApi, fetchPapersApi } from "@/features/assessments/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** The papers kept for an assessment. `onOpen` gets one with its questions. */
export default function useSavedPapers({ assessmentId, onOpen }) {
  const [busyId, setBusyId] = useState(null);
  const query = useQuery({
    queryKey: ["physical-papers", String(assessmentId)],
    queryFn: async () => (await fetchPapersApi(assessmentId)).data.data,
    // Every opening of the dialog starts from the current list.
    gcTime: 0,
    staleTime: 0,
  });

  const run = async (paperId, work) => {
    setBusyId(paperId);
    try {
      await work();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };
  const load = async (paperId) => (await fetchPaperApi(assessmentId, paperId)).data.data;

  return {
    papers: Array.isArray(query.data) ? query.data : [],
    isLoading: query.isPending,
    error: query.isError ? getErrorMessage(query.error) : "",
    refetch: query.refetch,
    busyId,
    open: (paperId) => run(paperId, async () => onOpen(await load(paperId))),
    copy: (paperId) =>
      run(paperId, async () => {
        const { title, language, settings, questions, passages } = await load(paperId);
        await createPaperApi(assessmentId, { title, language, settings, questions, passages });
        await query.refetch();
      }),
    remove: (paperId) =>
      run(paperId, async () => {
        await deletePaperApi(assessmentId, paperId);
        await query.refetch();
      }),
  };
}
