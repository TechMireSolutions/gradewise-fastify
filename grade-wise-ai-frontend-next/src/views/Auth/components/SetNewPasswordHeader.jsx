import { cn } from "@/lib/cn.js";
import { iconBadge } from "@/lib/ui.js";
import { FaKey } from "react-icons/fa";

export default function SetNewPasswordHeader() {
  return (
    <div className="mb-8 text-center">
      <div className="flex items-center justify-center mb-5">
        <div className={cn("p-3.5", "rounded-2xl", iconBadge)}>
          <FaKey className="text-white text-2xl" />
        </div>
      </div>
      <h1 className="text-2xl font-bold text-foreground tracking-tight mb-2">Set New Password</h1>
      <p className={cn("text-muted-foreground", "text-sm")}>Enter your new password below to complete the reset</p>
    </div>
  );
}
