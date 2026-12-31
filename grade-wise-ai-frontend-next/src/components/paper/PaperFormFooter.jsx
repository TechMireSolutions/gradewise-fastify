import { FaEdit, FaEye } from "react-icons/fa";
import { Button } from "@/components/ui";

/** Cancel, edit questions and preview buttons under the paper settings. */
export default function PaperFormFooter({ loading, t, onCancel, onEditQuestions, onPreview }) {
  return (
    <div className="border-t border-border flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4 mt-6">
      <Button type="button" variant="secondary" onClick={onCancel} className="w-full sm:w-auto">
        {t("cancel")}
      </Button>
      <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
        {loading && (
          <p role="status" className="text-sm text-muted-foreground">
            {t("preparingQuestions")}
          </p>
        )}
        <Button type="button" variant="secondary" onClick={onEditQuestions} disabled={loading} className="w-full sm:w-auto">
          <FaEdit aria-hidden="true" />
          {t("editQuestions")}
        </Button>
        <Button type="button" variant="success" onClick={onPreview} loading={loading} className="w-full sm:w-auto">
          {!loading && <FaEye aria-hidden="true" />}
          {t("previewPaper")}
        </Button>
      </div>
    </div>
  );
}
