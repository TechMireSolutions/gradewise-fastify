import { Button, FormFieldError, Label, Select } from "@/components/ui/index.js";
import InstituteKeyNotice from "../../Institutes/components/InstituteKeyNotice.jsx";

/** Asks people who work in an institute whether a new assessment is private or for the institute. */
export default function AssessmentAudienceField({ audience, error, onChange, disabled }) {
  const { options, institute, value, isSettled, isLoading, isShown, hasFailed, isRetrying, retry } = audience;
  if (!isShown) return null;
  return (
    <div className="space-y-4">
      <div className="max-w-xl">
        <Label htmlFor="audience">Who is this assessment for?</Label>
        <Select
          id="audience"
          name="audience"
          value={value}
          onChange={onChange}
          error={Boolean(error)}
          disabled={disabled || isLoading}
          aria-describedby={error ? "audience-hint audience-error" : "audience-hint"}
        >
          {!isSettled && <option value="">{isLoading ? "Loading institutes..." : "Choose"}</option>}
          <option value="private">Private: my own students</option>
          {options.map(({ id, name }) => (
            <option key={id} value={String(id)}>
              {name}
            </option>
          ))}
        </Select>
        <p id="audience-hint" className="mt-1.5 text-xs text-muted-foreground text-pretty">
          {institute
            ? "Only students of this institute can take it, its owner sees it and its results, and its own AI key is used."
            : "Only you and the site admins see it. No institute does."}{" "}
          This cannot be changed later.
        </p>
        <FormFieldError id="audience-error" message={error} />
      </div>
      {hasFailed && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-red-700 dark:text-red-400 text-pretty">
            Your institutes could not be loaded. Try again, or choose Private if this is for your own students.
          </p>
          <Button type="button" size="sm" variant="secondary" onClick={() => retry()} loading={isRetrying}>
            Try again
          </Button>
        </div>
      )}
      {institute && <InstituteKeyNotice institute={institute} />}
    </div>
  );
}
