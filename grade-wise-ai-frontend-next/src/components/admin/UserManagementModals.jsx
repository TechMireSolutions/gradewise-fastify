import Modal from "@/components/ui/Modal.jsx";
import NoticeModal from "@/components/ui/NoticeModal.jsx";
import AddUserModal from "./AddUserModal.jsx";
import ChangeRoleModal from "./ChangeRoleModal.jsx";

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

      <Modal
        isOpen={activeModal === "stop"}
        onClose={closeActiveModal}
        onConfirm={management.confirmStop}
        loading={Boolean(actionLoading?.startsWith("stop-"))}
        type="warning"
        title={`Stop the account of ${selectedUser?.name}?`}
        confirmText="Stop account"
      >
        <p>
          They are signed out at once and cannot sign in until someone starts the account again. Their exams, students and
          results stay, and their students can still take the exams.
        </p>
        {selectedUser?.onlyOwnerOf?.length > 0 && (
          <p className="mt-3 font-medium text-amber-700 dark:text-amber-400">
            Nobody else owns {selectedUser.onlyOwnerOf.join(", ")}. Until the account is started again, only site admins can
            do an owner&apos;s work there.
          </p>
        )}
      </Modal>

      <Modal
        isOpen={activeModal === "erase"}
        onClose={closeActiveModal}
        onConfirm={management.confirmErase}
        loading={Boolean(actionLoading?.startsWith("erase-"))}
        type="error"
        title={`Erase the personal data of ${selectedUser?.name}?`}
        confirmText="Erase for ever"
      >
        <p>
          Use this only when the person asks for their data to be deleted. Their name, email address, sign-in and saved AI
          key are removed. Their exams and results stay, under the name Deleted user. This cannot be undone.
        </p>
      </Modal>

      <NoticeModal modal={modal} onClose={closeModal} />
    </>
  );
}
