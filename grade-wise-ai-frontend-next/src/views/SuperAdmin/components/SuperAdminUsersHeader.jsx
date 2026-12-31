import { FaFileCsv, FaUserPlus, FaUsers } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button } from "@/components/ui/index.js";

export default function SuperAdminUsersHeader({ onExportCsv, exporting = false, onOpenCreateModal }) {
  return (
    <PageHeader
      eyebrow="Super Admin"
      title="Users"
      description="Find people, add accounts and change roles."
      icon={FaUsers}
    >
      <Button variant="secondary" onClick={onExportCsv} loading={exporting} title="Download the user list as CSV">
        <FaFileCsv className="w-3.5 h-3.5" aria-hidden="true" />
        Export CSV
      </Button>
      <Button variant="primary" onClick={onOpenCreateModal}>
        <FaUserPlus className="w-3.5 h-3.5" aria-hidden="true" />
        Add New User
      </Button>
    </PageHeader>
  );
}
