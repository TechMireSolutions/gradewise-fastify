import NoticeModal from "@/components/ui/NoticeModal.jsx";
import AddUserModal from "./AddUserModal.jsx";
import ChangeRoleModal from "./ChangeRoleModal.jsx";
import DeleteUserModal from "./DeleteUserModal.jsx";

/** The dialogs driven by `useUserManagement`. Pass the hook's return value as `management`. */
export default function UserManagementModals({ management }) {
  const { activeModal, closeActiveModal, selectedUser, actionLoading, modal, closeModal } = management;

  return (
    <>
      <AddUserModal
        isOpen={activeModal === "create"}
        onClose={closeActiveModal}
        onSubmit={management.handleCreateUser}
        loading={actionLoading === "create-user"}
      />

      <ChangeRoleModal
        isOpen={activeModal === "change-role"}
        onClose={closeActiveModal}
        user={selectedUser}
        onRoleChange={management.handleRoleChange}
        loading={Boolean(actionLoading?.startsWith("role-"))}
      />

      <DeleteUserModal
        isOpen={activeModal === "delete"}
        onClose={closeActiveModal}
        user={selectedUser}
        onConfirm={management.confirmDeleteUser}
        loading={Boolean(actionLoading?.startsWith("delete-"))}
      />

      <NoticeModal modal={modal} onClose={closeModal} />
    </>
  );
}
