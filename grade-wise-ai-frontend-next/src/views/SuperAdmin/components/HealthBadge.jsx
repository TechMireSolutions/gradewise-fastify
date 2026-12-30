import StatusBadge from "@/components/ui/StatusBadge.jsx";

const HEALTH = {
  checking: { variant: "info", label: "Checking..." },
  ok: { variant: "success", label: "Working" },
  degraded: { variant: "danger", label: "Problem found" },
  unreachable: { variant: "danger", label: "Cannot reach the server" },
};

/** Result of the last health check. `status` is a key of `HEALTH`. */
export default function HealthBadge({ status }) {
  return <StatusBadge size="md" {...(HEALTH[status] ?? HEALTH.checking)} />;
}
