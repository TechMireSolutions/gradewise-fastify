import { FaPlus, FaUserPlus } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button } from "@/components/ui/index.js";

export default function SuperAdminDashboardHeader({ user, onOpenCreateModal, onOpenSettingsModal }) {
  return (
    <PageHeader
      eyebrow={user?.name}
      title="Platform overview"
      description="Manage users, AI keys and system health, and see how the platform is used."
    >
      <Button variant="secondary" onClick={() => onOpenSettingsModal(null, 1)}>
        <FaPlus className="w-3.5 h-3.5" aria-hidden="true" />
        Add AI Key
      </Button>
      <Button variant="primary" onClick={onOpenCreateModal}>
        <FaUserPlus className="w-3.5 h-3.5" aria-hidden="true" />
        Add New User
      </Button>
    </PageHeader>
  );
}
