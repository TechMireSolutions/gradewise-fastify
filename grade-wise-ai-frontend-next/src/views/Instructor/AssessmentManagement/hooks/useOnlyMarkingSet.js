import { useEffect } from "react";
import { getMarkingChoice } from "../utils/markingSets.js";

/** Chooses the institute's set for a block that must have one, when there is only one for its type. */
export default function useOnlyMarkingSet({ questionBlocks, choices, onChange }) {
  useEffect(() => {
    questionBlocks.forEach((block, index) => {
      const { isAllowed, instituteSets } = getMarkingChoice(block, choices);
      if (!isAllowed && instituteSets.length === 1) onChange(index, "markingSet", instituteSets[0]);
    });
  }, [questionBlocks, choices, onChange]);
}
