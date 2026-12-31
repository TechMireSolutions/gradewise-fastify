import { FaCrown, FaPlus, FaUserPlus } from "react-icons/fa";
import WelcomeBanner from "@/components/layout/WelcomeBanner.jsx";
import { Button } from "@/components/ui/index.js";

export default function SuperAdminDashboardHeader({ user, onOpenCreateModal, onOpenSettingsModal }) {
  return (
    <WelcomeBanner
      eyebrow="Super Admin"
      title={`Welcome back, ${user?.name || "Super Admin"}!`}
      description="Manage users, AI keys and system health, and see how the platform is used."
      icon={FaCrown}
      aside={
        <div className="flex flex-col gap-2.5">
          <Button variant="primary" onClick={onOpenCreateModal}>
            <FaUserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Add New User
          </Button>
          <Button variant="secondary" onClick={() => onOpenSettingsModal(null, 1)}>
            <FaPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Add AI Key
          </Button>
        </div>
      }
    />
  );
}
