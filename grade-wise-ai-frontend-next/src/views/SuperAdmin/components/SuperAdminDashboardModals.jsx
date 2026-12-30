import NoticeModal from "@/components/ui/NoticeModal.jsx";
import UserManagementModals from "@/components/admin/UserManagementModals.jsx";
import AddNewLlmModal from "./AddNewLlmModal.jsx";

export default function SuperAdminDashboardModals({ management, apiConfig }) {
  return (
    <>
      <UserManagementModals management={management} />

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

      <NoticeModal modal={apiConfig.modal} onClose={apiConfig.closeModal} />
    </>
  );
}
