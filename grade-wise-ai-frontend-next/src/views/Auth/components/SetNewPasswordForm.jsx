import { SubmitButton } from "@/components/ui/index.js";
import { ConfirmPasswordField, NewPasswordField } from "@/components/auth/index.js";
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
      <NewPasswordField
        id="newPassword"
        name="newPassword"
        label="New Password"
        value={formData.newPassword}
        onChange={handleChange}
        error={errors.newPassword}
        placeholder="Enter new password"
      />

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

      <SubmitButton
        loading={loading}
        loadingText="Setting New Password..."
        icon={FaCheckCircle}
        className="w-full"
      >
        Set New Password
      </SubmitButton>
    </form>
  );
}
