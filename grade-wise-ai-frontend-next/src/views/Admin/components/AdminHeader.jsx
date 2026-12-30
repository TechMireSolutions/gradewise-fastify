import { FaUserPlus, FaUsers } from "react-icons/fa";
import WelcomeBanner from "@/components/layout/WelcomeBanner.jsx";
import { Button } from "@/components/ui/index.js";

export default function AdminHeader({ user, onOpenCreateModal }) {
  return (
    <WelcomeBanner
      eyebrow="Admin"
      title={`Welcome back, ${user?.name || "Admin"}!`}
      description="Find people, add accounts and change roles."
      icon={FaUsers}
      aside={
        onOpenCreateModal && (
          <Button variant="primary" onClick={onOpenCreateModal}>
            <FaUserPlus className="w-4 h-4" aria-hidden="true" />
            Add New User
          </Button>
        )
      }
    />
  );
}
