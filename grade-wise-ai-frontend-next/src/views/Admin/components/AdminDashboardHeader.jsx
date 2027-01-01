import { FaPlus, FaUserPlus } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button } from "@/components/ui/index.js";

export default function AdminDashboardHeader({ user, onOpenCreateModal, onOpenSettingsModal }) {
  return (
    <PageHeader
      eyebrow={user?.name}
      title="Platform overview"
      description="Users, institutes, AI keys and results of the whole platform."
    >
      <Button variant="secondary" onClick={() => onOpenSettingsModal(null, 1)}>
        <FaPlus className="w-3.5 h-3.5" aria-hidden="true" />
        Add AI key
      </Button>
      <Button variant="primary" onClick={onOpenCreateModal}>
        <FaUserPlus className="w-3.5 h-3.5" aria-hidden="true" />
        Add user
      </Button>
    </PageHeader>
  );
}
