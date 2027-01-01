import { FiBookmark } from "react-icons/fi";
import { DialogShell } from "@/components/ui/index.js";
import MarkingSetList from "./MarkingSetList.jsx";

/** The teacher's own marking sets, opened from a question block. Show it only while it is open. */
export default function MySetsDialog({ onClose }) {
  return (
    <DialogShell isOpen onClose={onClose} title="My marking sets" subtitle="Only you see and use these" icon={<FiBookmark aria-hidden="true" />} maxWidth="max-w-2xl">
      <div className="p-4 sm:p-6">
        <MarkingSetList emptyText="You have no marking sets. Choose “Save as set” in a question block, or make one here." />
      </div>
    </DialogShell>
  );
}
