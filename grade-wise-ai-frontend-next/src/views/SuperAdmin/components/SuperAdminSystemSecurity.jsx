import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import {
  FaShieldAlt,
  FaNetworkWired,
  FaMicrochip,
  FaTerminal,
} from "react-icons/fa";

export default function SuperAdminSystemSecurity() {
  return (
    <div>
      <h2 className="text-base font-semibold text-foreground mb-3 flex items-center gap-2">
        <FaShieldAlt className="w-4 h-4 text-indigo-500" />
        Security & Runtime Configuration
      </h2>

      <div className={cn(card, "p-5 sm:p-6")}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl bg-input border border-border">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground mb-1">
              <FaShieldAlt className="w-3.5 h-3.5 text-emerald-500" />
              API Key Encryption
            </div>
            <div className="text-sm font-bold text-foreground">
              AES-256 Vault Active
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Provider keys encrypted at rest
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-input border border-border">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground mb-1">
              <FaNetworkWired className="w-3.5 h-3.5 text-indigo-500" />
              Cookie Session Guard
            </div>
            <div className="text-sm font-bold text-foreground">
              httpOnly + SameSite
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              gradewise_token with Fastify JWT
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-input border border-border">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground mb-1">
              <FaMicrochip className="w-3.5 h-3.5 text-violet-500" />
              AI SDK Multi-Provider
            </div>
            <div className="text-sm font-bold text-foreground">
              Vercel AI SDK 7
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Dynamic key rotation & load balancing
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-input border border-border">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground mb-1">
              <FaTerminal className="w-3.5 h-3.5 text-amber-500" />
              Process Orchestration
            </div>
            <div className="text-sm font-bold text-foreground">
              PM2 Ecosystem
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              API & Worker instances running
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
