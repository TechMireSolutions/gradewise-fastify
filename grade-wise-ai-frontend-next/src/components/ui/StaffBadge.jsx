import StatusBadge from "./StatusBadge.jsx";

/** Marks an instructor or admin in a list of exam takers. Their results are left out of class averages. */
export default function StaffBadge({ className }) {
  return (
    <StatusBadge variant="neutral" size="sm" className={className}>
      Staff, not in averages
    </StatusBadge>
  );
}
