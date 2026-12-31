"use client";

import PageHeader from "@/components/layout/PageHeader.jsx";
import { cn } from "@/lib/cn.js";
import { page, pageInner, statSurface } from "@/lib/ui.js";
import { ErrorState, Modal, Button } from "@/components/ui";
import { FaKey } from "react-icons/fa";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useSuperAdminApiConfig from "./hooks/useSuperAdminApiConfig.js";
import ApiConfigSidebar from "./components/ApiConfigSidebar.jsx";
import StoredKeysTable from "./components/StoredKeysTable.jsx";
import AddNewLlmModal from "./components/AddNewLlmModal.jsx";
import { getPurposeLabel } from "./constants/superAdminConstants.js";
import ByokPolicyCard from "./components/ByokPolicyCard.jsx";

export default function SuperAdminApiConfig() {
  const {
    aiState,
    keysLoaded,
    keysError,
    refreshAllKeyLists,
    setConfigSubTab,
    setActiveProvider,
    purpose,
    provider,
    totalPdfKeys,
    totalTextKeys,
    totalGradingKeys,
    totalKeys,
    configuredCount,
    configLoading,
    actionLoading,
    pendingKeyDelete,
    isSettingsModalOpen,
    modalInitialStep,
    openSettingsModal,
    closeSettingsModal,
    modal,
    closeModal,
    handleSaveLlm,
    handleTestStoredKey,
    handleDeleteStoredKey,
    confirmDeleteKey,
    handleTestInlineKey,
  } = useSuperAdminApiConfig();

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Super Admin"
          title="AI Keys"
          description="Provider keys and models for reading PDFs, writing questions and grading."
          icon={FaKey}
        >
          <div className="flex gap-3 flex-shrink-0">
            <div className={cn(statSurface.indigo, "p-3 sm:p-4 text-center min-w-[80px]")}>
              <div className="text-xl sm:text-2xl font-bold text-foreground leading-none">{keysLoaded ? totalKeys : "—"}</div>
              <div className="text-xs text-muted-foreground mt-0.5">Total keys</div>
            </div>
            <div className={cn(statSurface.emerald, "p-3 sm:p-4 text-center min-w-[80px]")}>
              <div className="text-xl sm:text-2xl font-bold text-foreground leading-none">
                {keysLoaded ? configuredCount : "—"}
                <span className="text-sm font-normal text-muted-foreground">/6</span>
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {getPurposeLabel(purpose)} providers
              </div>
            </div>
          </div>
        </PageHeader>

        <ByokPolicyCard />

        {keysError && !keysLoaded ? (
          <ErrorState title="Could not load the saved keys" message={keysError} onRetry={refreshAllKeyLists} />
        ) : (
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Sidebar (Purpose selection & quick settings trigger) */}
            <ApiConfigSidebar
              purpose={purpose}
              activeProvider={provider}
              totalPdfKeys={totalPdfKeys}
              totalTextKeys={totalTextKeys}
              totalGradingKeys={totalGradingKeys}
              onSelectPurpose={setConfigSubTab}
              onSelectProvider={(p) => setActiveProvider((prev) => ({ ...prev, [purpose]: p }))}
              onOpenSettings={openSettingsModal}
              aiState={aiState}
            />

            {/* Main Area: Stored Keys Table */}
            <div className="flex-1 min-w-0">
              <StoredKeysTable
                purpose={purpose}
                aiState={aiState}
                activeProvider={provider}
                actionLoading={actionLoading}
                onSelectProvider={(p) => setActiveProvider((prev) => ({ ...prev, [purpose]: p }))}
                onOpenSettings={openSettingsModal}
                onTestStoredKey={handleTestStoredKey}
                onDeleteStoredKey={handleDeleteStoredKey}
              />
            </div>
          </div>
        )}
      </MainLandmark>

      {/* Add New LLM Modal */}
      <AddNewLlmModal
        isOpen={isSettingsModalOpen}
        onClose={closeSettingsModal}
        initialPurpose={purpose}
        initialProvider={provider}
        initialStep={modalInitialStep}
        aiState={aiState}
        configLoading={configLoading}
        onSaveLlm={handleSaveLlm}
        onTestInlineKey={handleTestInlineKey}
        totalPdfKeys={totalPdfKeys}
        totalTextKeys={totalTextKeys}
        totalGradingKeys={totalGradingKeys}
      />

      {/* Confirmation & Alert Modal */}
      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        loading={Boolean(actionLoading)}
        actions={
          pendingKeyDelete ? (
            <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-2 sm:justify-end">
              <Button
                variant="secondary"
                onClick={closeModal}
                disabled={Boolean(actionLoading)}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={confirmDeleteKey}
                disabled={Boolean(actionLoading)}
                className="w-full sm:w-auto"
              >
                {actionLoading ? "Deleting..." : "Delete Key"}
              </Button>
            </div>
          ) : undefined
        }
      />
    </div>
  );
}
