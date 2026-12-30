import { IconField } from "@/components/ui/index.js";
import { ConfirmPasswordField, NewPasswordField } from "@/components/auth/index.js";
import { FaUser, FaEnvelope } from "react-icons/fa";
import StudentFormActions from "./StudentFormActions.jsx";

export default function RegisterStudentForm({
  formData,
  errors = {},
  onChange,
  onSubmit,
  isLoading = false,
  compact = false,
  onCancel,
}) {
  return (
    <form onSubmit={onSubmit} className={compact ? "space-y-4" : "space-y-5"} noValidate>
      <IconField
        id="student-name"
        name="name"
        label="Full Name"
        icon={FaUser}
        autoComplete="name"
        value={formData.name}
        onChange={onChange}
        error={errors.name}
        placeholder="John Doe"
        required
      />

      <IconField
        id="student-email"
        name="email"
        type="email"
        label="Email Address"
        icon={FaEnvelope}
        value={formData.email}
        onChange={onChange}
        error={errors.email}
        placeholder="student@example.com"
        required
      />

      <NewPasswordField
        id="student-password"
        value={formData.password}
        onChange={onChange}
        error={errors.password}
      />

      <ConfirmPasswordField
        id="student-confirmPassword"
        name="confirmPassword"
        value={formData.confirmPassword}
        password={formData.password}
        onChange={onChange}
        error={errors.confirmPassword}
        placeholder="Re-enter password"
        required
      />

      <StudentFormActions
        onCancel={compact ? undefined : onCancel}
        loading={isLoading}
        loadingText="Registering..."
      >
        Register Student
      </StudentFormActions>
    </form>
  );
}
