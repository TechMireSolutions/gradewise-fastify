import { useState } from "react";
import { getSource, listSources } from "@/utils/studentAssessments.js";

/** Narrows a student's assessments to one institute or private teacher. Give the result to `SourceFilter`. */
export default function useSourceFilter(assessments) {
  const [wanted, setSource] = useState("");
  const sources = listSources(assessments);
  // The chosen one can disappear, for example after a refresh.
  const source = sources.some(({ key }) => key === wanted) ? wanted : "";
  return {
    sources,
    source,
    setSource,
    shown: source ? assessments.filter((assessment) => getSource(assessment).key === source) : assessments,
  };
}
