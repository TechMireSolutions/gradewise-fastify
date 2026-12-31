import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { StatusBadge } from "@/components/ui/index.js";
import { FaServer } from "react-icons/fa";
import { buildSystemServices } from "../constants/systemServices.js";

export default function SuperAdminSystemServices({ checks }) {
  const services = buildSystemServices(checks);

  return (
    <div className="mb-8">
      <h2 className="text-base font-semibold text-foreground mb-3 flex items-center gap-2">
        <FaServer className="w-4 h-4 text-primary" />
        Services
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {services.map((svc) => {
          const Icon = svc.icon;
          const isOk = svc.status === "healthy";
          const isWarn = svc.status === "warning";

          return (
            <div
              key={svc.id}
              className={cn(card, "@container p-5 flex flex-col justify-between relative overflow-hidden")}
            >
              <div className="flex flex-col @xs:flex-row @xs:items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <span className="p-2.5 rounded-lg bg-input border border-border text-foreground shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{svc.name}</h3>
                    <p className="text-xs text-muted-foreground">{svc.subtitle}</p>
                  </div>
                </div>

                <StatusBadge
                  variant={isOk ? "success" : isWarn ? "warning" : svc.status === "unhealthy" ? "danger" : "neutral"}
                  size="sm"
                  className="self-start"
                  label={svc.statusLabel}
                />
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed">
                {svc.details}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
