import Button from "./Button.jsx";
import LoadingSpinner from "./LoadingSpinner.jsx";

/** Primary form button that swaps its icon and label while the form is sending. */
export default function SubmitButton({ loading, loadingText, icon: Icon, disabled = false, className, children }) {
  return (
    <Button type="submit" variant="primary" disabled={loading || disabled} className={className}>
      {loading ? (
        <LoadingSpinner size="sm" color="white" type="dots" />
      ) : (
        <Icon className="shrink-0" aria-hidden="true" />
      )}
      <span>{loading ? loadingText : children}</span>
    </Button>
  );
}
