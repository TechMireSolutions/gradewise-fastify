import {
  Button,
  FormFieldError,
  Input,
  Label,
  LoadingSpinner,
  PasswordInput,
} from "@/components/ui/index.js";
import { ConfirmPasswordField, PasswordRequirements } from "@/components/auth/index.js";
import {
  FaUser,
  FaEnvelope,
  FaUserPlus,
  FaArrowLeft,
} from "react-icons/fa";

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
      <div>
        <Label htmlFor="student-name">Full Name</Label>
        <div className="relative">
          <FaUser className="absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none z-10" aria-hidden="true" />
          <Input
            id="student-name"
            name="name"
            type="text"
            autoComplete="name"
            value={formData.name}
            onChange={onChange}
            error={Boolean(errors.name)}
            aria-describedby={errors.name ? "student-name-error" : undefined}
            placeholder="John Doe"
            required
          />
        </div>
        <FormFieldError id="student-name-error" message={errors.name} />
      </div>

      <div>
        <Label htmlFor="student-email">Email Address</Label>
        <div className="relative">
          <FaEnvelope className="absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none z-10" aria-hidden="true" />
          <Input
            id="student-email"
            name="email"
            type="email"
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={formData.email}
            onChange={onChange}
            error={Boolean(errors.email)}
            aria-describedby={errors.email ? "student-email-error" : undefined}
            placeholder="student@example.com"
            required
          />
        </div>
        <FormFieldError id="student-email-error" message={errors.email} />
      </div>

      <div>
        <Label htmlFor="student-password">Password</Label>
        <PasswordInput
          id="student-password"
          name="password"
          autoComplete="new-password"
          value={formData.password}
          onChange={onChange}
          error={Boolean(errors.password)}
          aria-describedby={errors.password ? "student-password-error" : "student-password-rules"}
          placeholder="Min. 8 chars (upper, lower, number, symbol)"
          required
        />
        <FormFieldError id="student-password-error" message={errors.password} />
        <div id="student-password-rules" className="mt-2.5">
          <PasswordRequirements password={formData.password} />
        </div>
      </div>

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

      <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-border">
        {!compact && onCancel && (
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
          >
            <FaArrowLeft className="shrink-0" aria-hidden="true" />
            <span>Cancel</span>
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <LoadingSpinner size="sm" color="white" type="dots" />
              <span>Registering...</span>
            </>
          ) : (
            <>
              <FaUserPlus className="shrink-0" aria-hidden="true" />
              <span>Register Student</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
