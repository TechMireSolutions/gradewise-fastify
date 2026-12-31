import { FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { statusTone } from "@/lib/ui.js";

export default function SuperAdminSystemBanner({ isHealthy, healthData }) {
  const Icon = isHealthy ? FaCheckCircle : FaExclamationTriangle;

  return (
    <div className={cn("p-5 rounded-xl border mb-6 flex items-center gap-3.5", isHealthy ? statusTone.success : statusTone.danger)}>
      <Icon className="w-6 h-6 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-foreground">
          {isHealthy ? "All services are working" : "A service has a problem"}
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Last checked at {new Date(healthData.timestamp).toLocaleTimeString()}
          {healthData.version && `, backend version ${healthData.version}`}
        </p>
      </div>
    </div>
  );
}
