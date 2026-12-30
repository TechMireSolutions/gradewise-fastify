"use client";

import { useState, useEffect } from "react";
import { FaUser, FaEnvelope, FaUserPlus } from "react-icons/fa";
import {
  Input,
  PasswordInput,
  Button,
  Label,
  DialogShell,
  FormFieldError,
} from "@/components/ui/index.js";
import { ConfirmPasswordField, PasswordRequirements } from "@/components/auth/index.js";
import RoleSelectorCards from "@/components/admin/RoleSelectorCards.jsx";
import { createUserSchema } from "@/schemas/authSchemas.js";
import { parseZodFieldErrors } from "@/utils/parseZodFieldErrors.js";

export default function AddUserModal({ isOpen, onClose, onSubmit, loading = false }) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "instructor",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      setFormData({
        name: "",
        email: "",
        role: "instructor",
        password: "",
        confirmPassword: "",
      });
      setErrors({});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: "" } : prev));
  };

  const handleRoleSelect = (roleId) => {
    setFormData((prev) => ({ ...prev, role: roleId }));
    setErrors((prev) => (prev.role ? { ...prev, role: "" } : prev));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = createUserSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors = parseZodFieldErrors(result.error) || {};
      setErrors(fieldErrors);
      const firstKey = Object.keys(fieldErrors)[0];
      if (firstKey) {
        const idMap = {
          name: "add-user-name",
          email: "add-user-email",
          password: "add-user-password",
          confirmPassword: "add-user-confirm-password",
        };
        if (idMap[firstKey]) {
          document.getElementById(idMap[firstKey])?.focus();
        }
      }
      return;
    }

    try {
      await onSubmit(formData);
    } catch (err) {
      if (err?.fieldErrors) {
        setErrors(err.fieldErrors);
      }
    }
  };

  return (
    <DialogShell
      isOpen={isOpen}
      onClose={onClose}
      title="Add New User"
      subtitle="Register a new student, instructor, or administrator with verified status."
      icon={<FaUserPlus className="w-4 h-4" aria-hidden="true" />}
      maxWidth="max-w-xl"
      preventClose={loading}
    >
      <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6" noValidate>
        <div>
          <Label htmlFor="add-user-name" required>
            Full Name
          </Label>
          <div className="relative">
            <FaUser
              className="absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none z-10"
              aria-hidden="true"
            />
            <Input
              id="add-user-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="e.g. Dr. Ada Lovelace"
              value={formData.name}
              onChange={handleChange}
              error={Boolean(errors.name)}
              aria-describedby={errors.name ? "add-user-name-error" : undefined}
              required
              autoFocus
            />
          </div>
          <FormFieldError id="add-user-name-error" message={errors.name} />
        </div>

        <div>
          <Label htmlFor="add-user-email" required>
            Email Address
          </Label>
          <div className="relative">
            <FaEnvelope
              className="absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none z-10"
              aria-hidden="true"
            />
            <Input
              id="add-user-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="e.g. ada@university.edu"
              value={formData.email}
              onChange={handleChange}
              error={Boolean(errors.email)}
              aria-describedby={errors.email ? "add-user-email-error" : undefined}
              required
            />
          </div>
          <FormFieldError id="add-user-email-error" message={errors.email} />
        </div>

        <div>
          <Label required className="mb-2">
            Platform Role
          </Label>
          <RoleSelectorCards
            value={formData.role}
            onChange={handleRoleSelect}
            layout="grid"
            ariaLabel="Platform Role Selection"
          />
          <FormFieldError message={errors.role} />
        </div>

        <div>
          <Label htmlFor="add-user-password" required>
            Temporary Password
          </Label>
          <PasswordInput
            id="add-user-password"
            name="password"
            autoComplete="new-password"
            placeholder="Min. 8 chars (upper, lower, number, symbol)"
            value={formData.password}
            onChange={handleChange}
            error={Boolean(errors.password)}
            aria-describedby={errors.password ? "add-user-password-error" : "add-user-password-rules"}
            required
          />
          <FormFieldError id="add-user-password-error" message={errors.password} />
          {formData.password && (
            <div id="add-user-password-rules" className="mt-2.5">
              <PasswordRequirements password={formData.password} />
            </div>
          )}
        </div>

        <ConfirmPasswordField
          id="add-user-confirm-password"
          name="confirmPassword"
          value={formData.confirmPassword}
          password={formData.password}
          onChange={handleChange}
          error={errors.confirmPassword}
          placeholder="Re-type password"
          required
        />

        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={loading}
            className="w-full sm:w-auto"
          >
            {loading ? "Creating..." : "Create User"}
          </Button>
        </div>
      </form>
    </DialogShell>
  );
}
