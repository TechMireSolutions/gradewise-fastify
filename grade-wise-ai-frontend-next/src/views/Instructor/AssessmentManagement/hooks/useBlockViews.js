import { useCallback, useState } from "react";

/**
 * How each question block is shown, by its id: `{ isCollapsed, isMoreOpen }`. A block without an entry is open,
 * with its further options closed. Entries stay, so a block that comes back with Undo looks as it did.
 */
export default function useBlockViews() {
  const [views, setViews] = useState({});
  const changeViews = useCallback(
    (ids, change) => setViews((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, { ...prev[id], ...change }])) })),
    []
  );
  return { views, changeViews };
}
