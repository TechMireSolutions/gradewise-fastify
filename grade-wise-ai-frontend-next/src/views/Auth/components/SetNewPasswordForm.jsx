import { Button, Label, LoadingSpinner, PasswordInput } from "@/components/ui/index.js";
import { PasswordRequirements } from "@/components/auth/index.js";
import { FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";

export default function SetNewPasswordForm({
  formData,
  errors,
  loading,
  isPasswordsMatching,
  isPasswordsMismatched,
  handleChange,
  handleSubmit,
}) {
  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {/* New Password field */}
      <div>
        <Label htmlFor="newPassword">New Password</Label>
        <PasswordInput
          id="newPassword"
          name="newPassword"
          autoComplete="new-password"
          value={formData.newPassword}
          onChange={handleChange}
          error={Boolean(errors.newPassword)}
          aria-describedby={errors.newPassword ? "newPassword-error" : "newPassword-rules"}
          placeholder="Enter new password"
          required
        />
        {errors.newPassword && (
          <p id="newPassword-error" role="alert" className="text-red-500 dark:text-red-400 text-xs mt-1.5 flex items-center gap-1.5">
            <FaExclamationTriangle className="shrink-0" />
            <span>{errors.newPassword}</span>
          </p>
        )}
        <div id="newPassword-rules" className="mt-2.5">
          <PasswordRequirements password={formData.newPassword} />
        </div>
      </div>

      {/* Confirm Password field */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <Label htmlFor="confirmPassword" className="mb-0">
            Confirm Password
          </Label>
          {isPasswordsMatching && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <FaCheckCircle className="w-3 h-3" />
              <span>Passwords match</span>
            </span>
          )}
        </div>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          autoComplete="new-password"
          value={formData.confirmPassword}
          onChange={handleChange}
          error={Boolean(errors.confirmPassword || isPasswordsMismatched)}
          aria-describedby={
            errors.confirmPassword
              ? "confirmPassword-error"
              : isPasswordsMismatched
              ? "confirmPassword-mismatch"
              : undefined
          }
          placeholder="Confirm new password"
          required
        />
        {errors.confirmPassword && (
          <p id="confirmPassword-error" role="alert" className="text-red-500 dark:text-red-400 text-xs mt-1.5 flex items-center gap-1.5">
            <FaExclamationTriangle className="shrink-0" />
            <span>{errors.confirmPassword}</span>
          </p>
        )}
        {!errors.confirmPassword && isPasswordsMismatched && (
          <p id="confirmPassword-mismatch" role="alert" className="text-amber-600 dark:text-amber-400 text-xs mt-1.5 flex items-center gap-1.5">
            <FaExclamationTriangle className="shrink-0" />
            <span>Passwords do not match yet</span>
          </p>
        )}
      </div>

      {/* Submit button */}
      <Button
        type="submit"
        variant="primary"
        disabled={loading}
        className="w-full"
      >
        {loading ? (
          <>
            <LoadingSpinner size="sm" color="white" type="dots" />
            <span>Setting New Password...</span>
          </>
        ) : (
          <>
            <FaCheckCircle className="shrink-0" />
            <span>Set New Password</span>
          </>
        )}
      </Button>
    </form>
  );
}
