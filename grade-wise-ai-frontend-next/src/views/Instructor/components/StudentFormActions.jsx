import { FaArrowLeft, FaUserPlus } from "react-icons/fa";
import { Button, SubmitButton } from "@/components/ui/index.js";

/** Cancel and submit buttons shared by the register and enroll student forms. */
export default function StudentFormActions({ onCancel, loading, loadingText, children }) {
  return (
    <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-border">
      {onCancel && (
        <Button type="button" variant="secondary" onClick={onCancel}>
          <FaArrowLeft className="shrink-0" aria-hidden="true" />
          <span>Cancel</span>
        </Button>
      )}
      <SubmitButton loading={loading} loadingText={loadingText} icon={FaUserPlus}>
        {children}
      </SubmitButton>
    </div>
  );
}
