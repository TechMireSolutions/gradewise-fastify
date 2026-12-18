import { FaUserPlus, FaFileCsv } from "react-icons/fa";
import { Button } from "@/components/ui/index.js";

export default function SuperAdminUsersHeader({
  onExportCsv,
  onOpenCreateModal,
}) {
  return (
    <div className="mb-6 sm:mb-8">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">
        Access Control & RBAC
      </p>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight text-balance">
            User & Role Management
          </h1>
          <p className="text-sm text-muted-foreground mt-1 text-pretty">
            Search, filter, invite, and reassign roles across all platform accounts.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          <Button
            variant="secondary"
            onClick={onExportCsv}
            className="gap-2"
            title="Download user directory as CSV"
          >
            <FaFileCsv className="w-3.5 h-3.5 text-emerald-500" />
            Export CSV
          </Button>

          <Button
            variant="primary"
            onClick={onOpenCreateModal}
            className="gap-2"
          >
            <FaUserPlus className="w-3.5 h-3.5" />
            Add New User
          </Button>
        </div>
      </div>
    </div>
  );
}
