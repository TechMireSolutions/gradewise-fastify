import { useSearchParams } from "next/navigation";
import { useMyInstitutes } from "@/hooks/useInstitutes.js";

const PRIVATE = "private";

/**
 * Who a new assessment is for. `chosen` is the form's own value. Until something is chosen it is
 * the institute in the page address, as set by an institute's page, or else private.
 */
export default function useAssessmentAudience(chosen) {
  const fromAddress = useSearchParams().get("institute");
  const query = useMyInstitutes();
  const options = query.institutes.filter(({ canCreateAssessments }) => canCreateAssessments);
  const wanted = chosen ?? fromAddress ?? PRIVATE;
  const institute = options.find(({ id }) => String(id) === wanted) ?? null;
  return {
    options,
    institute,
    value: institute || wanted === PRIVATE ? wanted : "",
    /** False while the wanted institute is loading or cannot be used, so that nothing becomes private by mistake. */
    isSettled: wanted === PRIVATE || institute !== null,
    isLoading: query.isLoading,
  };
}
