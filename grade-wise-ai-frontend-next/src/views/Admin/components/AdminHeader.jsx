import { FaUserPlus } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button } from "@/components/ui/index.js";

export default function AdminHeader({ user, onOpenCreateModal }) {
  return (
    <PageHeader
      eyebrow={user?.name}
      title="Administration"
      description="Find people, add accounts and change roles."
    >
      {onOpenCreateModal && (
        <Button variant="primary" onClick={onOpenCreateModal}>
          <FaUserPlus className="w-4 h-4" aria-hidden="true" />
          Add New User
        </Button>
      )}
    </PageHeader>
  );
}
