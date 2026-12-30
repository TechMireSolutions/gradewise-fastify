import Button from "./Button.jsx";

/** Cancel and confirm buttons at the bottom of a DialogShell. */
export default function DialogActions({
  onCancel,
  onConfirm,
  loading = false,
  disabled = false,
  variant = "primary",
  loadingLabel,
  children,
}) {
  return (
    <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border">
      <Button
        type="button"
        variant="secondary"
        onClick={onCancel}
        disabled={loading}
        className="w-full sm:w-auto"
      >
        Cancel
      </Button>
      <Button
        type={onConfirm ? "button" : "submit"}
        variant={variant}
        onClick={onConfirm}
        loading={loading}
        disabled={disabled}
        className="w-full sm:w-auto"
      >
        {loading ? loadingLabel : children}
      </Button>
    </div>
  );
}
