import Modal from "@/components/ui/Modal.jsx";
import AddUserModal from "./AddUserModal.jsx";
import ChangeRoleModal from "./ChangeRoleModal.jsx";
import DeleteUserModal from "./DeleteUserModal.jsx";

export default function SuperAdminUsersModals({
  activeModal,
  closeActiveModal,
  handleCreateUser,
  actionLoading,
  selectedUser,
  handleRoleChange,
  confirmDeleteUser,
  modal,
  closeModal,
}) {
  return (
    <>
      {/* ─── Popup Modal Forms (Pure Dialogs) ────────────────────────────────── */}

      {/* 1. Add User Popup Form */}
      <AddUserModal
        isOpen={activeModal === "create"}
        onClose={closeActiveModal}
        onSubmit={handleCreateUser}
        loading={actionLoading === "create-user"}
      />

      {/* 2. Change Role Popup Form */}
      <ChangeRoleModal
        isOpen={activeModal === "change-role"}
        onClose={closeActiveModal}
        user={selectedUser}
        onRoleChange={handleRoleChange}
        loading={Boolean(actionLoading?.startsWith("role-"))}
      />

      {/* 3. Delete Confirmation Popup Modal */}
      <DeleteUserModal
        isOpen={activeModal === "delete"}
        onClose={closeActiveModal}
        user={selectedUser}
        onConfirm={confirmDeleteUser}
        loading={Boolean(actionLoading?.startsWith("delete-"))}
      />

      {/* 4. Notification Alert Modal */}
      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        type={modal.type}
        title={modal.title}
      >
        {modal.message}
      </Modal>
    </>
  );
}
