import { Button, FormFieldError, Label, LoadingSpinner, PasswordInput } from "@/components/ui/index.js";
import { ConfirmPasswordField, PasswordRequirements } from "@/components/auth/index.js";
import { FaCheckCircle } from "react-icons/fa";

export default function SetNewPasswordForm({
  formData,
  errors,
  loading,
  handleChange,
  handleSubmit,
}) {
  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
        <FormFieldError id="newPassword-error" message={errors.newPassword} />
        <div id="newPassword-rules" className="mt-2.5">
          <PasswordRequirements password={formData.newPassword} />
        </div>
      </div>

      <ConfirmPasswordField
        id="confirmPassword"
        name="confirmPassword"
        value={formData.confirmPassword}
        password={formData.newPassword}
        onChange={handleChange}
        error={errors.confirmPassword}
        placeholder="Confirm new password"
        required
      />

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
            <FaCheckCircle className="shrink-0" aria-hidden="true" />
            <span>Set New Password</span>
          </>
        )}
      </Button>
    </form>
  );
}
