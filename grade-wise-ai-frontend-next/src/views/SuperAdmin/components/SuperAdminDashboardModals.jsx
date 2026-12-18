import Modal from "@/components/ui/Modal.jsx";
import AddUserModal from "./AddUserModal.jsx";
import ChangeRoleModal from "./ChangeRoleModal.jsx";
import DeleteUserModal from "./DeleteUserModal.jsx";
import AddNewLlmModal from "./AddNewLlmModal.jsx";

export default function SuperAdminDashboardModals({
  activeModal,
  closeActiveModal,
  handleCreateUser,
  actionLoading,
  selectedUser,
  handleRoleChange,
  confirmDeleteUser,
  apiConfig,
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

      {/* 4. Quick AI Key Configuration / Add New LLM Modal */}
      <AddNewLlmModal
        isOpen={apiConfig.isSettingsModalOpen}
        onClose={apiConfig.closeSettingsModal}
        initialPurpose={apiConfig.purpose}
        initialProvider={apiConfig.provider}
        initialStep={apiConfig.modalInitialStep}
        aiState={apiConfig.aiState}
        configLoading={apiConfig.configLoading}
        onSaveLlm={apiConfig.handleSaveLlm}
        onTestInlineKey={apiConfig.handleTestInlineKey}
        totalPdfKeys={apiConfig.totalPdfKeys}
        totalTextKeys={apiConfig.totalTextKeys}
      />

      {/* 5. General Notification Alert Modal (Unifies User Management and AI Config alerts) */}
      <Modal
        isOpen={modal.isOpen || apiConfig.modal.isOpen}
        onClose={() => {
          if (modal.isOpen) closeModal();
          if (apiConfig.modal.isOpen) apiConfig.closeModal();
        }}
        type={modal.isOpen ? modal.type : apiConfig.modal.type}
        title={modal.isOpen ? modal.title : apiConfig.modal.title}
      >
        {modal.isOpen ? modal.message : apiConfig.modal.message}
      </Modal>
    </>
  );
}
