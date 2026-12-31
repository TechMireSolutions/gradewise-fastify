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
  const hasLoaded = query.data !== undefined;
  const hasFailed = !hasLoaded && query.errorUpdateCount > 0;
  const wanted = chosen ?? fromAddress ?? PRIVATE;
  const institute = options.find(({ id }) => String(id) === wanted) ?? null;
  // Private is only assumed once it is known which institutes there are to choose from.
  const isPrivate = wanted === PRIVATE && (chosen === PRIVATE || hasLoaded);
  return {
    options,
    institute,
    value: institute || isPrivate ? wanted : "",
    /** False while the institutes are loading or the wanted one cannot be used, so that nothing becomes private by mistake. */
    isSettled: isPrivate || institute !== null,
    isLoading: query.isLoading,
    /** Whether there is anything to ask. While the list loads, only a wanted institute shows that there is. */
    isShown: options.length > 0 || hasFailed || wanted !== PRIVATE,
    hasFailed,
    isRetrying: query.isFetching,
    retry: query.refetch,
  };
}
