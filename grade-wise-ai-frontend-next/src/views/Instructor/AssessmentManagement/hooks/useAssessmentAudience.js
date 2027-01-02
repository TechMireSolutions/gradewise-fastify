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
  const isSettled = isPrivate || institute !== null;
  // While the list loads, only a wanted institute shows that there is anything to ask.
  const isShown = options.length > 0 || hasFailed || wanted !== PRIVATE;
  return {
    options,
    institute,
    value: institute || isPrivate ? wanted : "",
    /** False while the institutes are loading or the wanted one cannot be used, so that nothing becomes private by mistake. */
    isSettled,
    isLoading: query.isLoading,
    /** Whether there is anything to ask. */
    isShown,
    /** By input id, for the form's own errors. Empty while there is nothing to choose from yet. */
    errors: isShown && !isSettled && !query.isLoading ? { audience: "Choose “Private” or one of your institutes." } : {},
    hasFailed,
    isRetrying: query.isFetching,
    retry: query.refetch,
  };
}
