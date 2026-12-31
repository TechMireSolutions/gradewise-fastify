import Modal from "@/components/ui/Modal.jsx";
import { Button } from "@/components/ui";

/** Says why the questions could not be generated, and offers another way to go on. */
export default function PaperIssueAlertModal({ message, onClose, onRetry, onWriteMyself, t }) {
  return (
    <Modal
      isOpen={Boolean(message)}
      onClose={onClose}
      type="warning"
      title={t("problemTitle")}
      zIndex="z-[120]"
      actions={
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
          <Button type="button" variant="secondary" size="sm" onClick={onWriteMyself} className="w-full sm:w-auto">
            {t("writeMyself")}
          </Button>
          <Button type="button" size="sm" onClick={onRetry} className="w-full sm:w-auto">
            {t("tryAgain")}
          </Button>
        </div>
      }
    >
      <div className="space-y-2 text-start">
        <p className="text-sm font-semibold text-foreground">{message}</p>
        <p className="text-sm text-muted-foreground">{t("problemHint")}</p>
      </div>
    </Modal>
  );
}
