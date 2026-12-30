"use client";

import { useEffect } from "react";
import { FaUser, FaEnvelope, FaUserPlus } from "react-icons/fa";
import { DialogActions, DialogShell, FormFieldError, IconField, Label } from "@/components/ui/index.js";
import { ConfirmPasswordField, NewPasswordField } from "@/components/auth/index.js";
import RoleSelectorCards from "@/components/admin/RoleSelectorCards.jsx";
import { createUserSchema } from "@/schemas/authSchemas.js";
import useFormFields from "@/hooks/useFormFields.js";

const EMPTY_FORM = {
  name: "",
  email: "",
  role: "instructor",
  password: "",
  confirmPassword: "",
};

const FIELD_IDS = {
  name: "add-user-name",
  email: "add-user-email",
  password: "add-user-password",
  confirmPassword: "add-user-confirm-password",
};

export default function AddUserModal({ isOpen, onClose, onSubmit, loading = false }) {
  const { formData, errors, handleChange, resetForm, validate } = useFormFields(EMPTY_FORM, FIELD_IDS);

  useEffect(() => {
    if (isOpen) resetForm();
  }, [isOpen, resetForm]);

  if (!isOpen) return null;

  const handleRoleSelect = (roleId) => handleChange({ target: { name: "role", value: roleId } });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate(createUserSchema)) onSubmit(formData);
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
        <IconField
          id="add-user-name"
          name="name"
          label="Full Name"
          icon={FaUser}
          autoComplete="name"
          placeholder="e.g. Dr. Ada Lovelace"
          value={formData.name}
          onChange={handleChange}
          error={errors.name}
          required
          autoFocus
        />

        <IconField
          id="add-user-email"
          name="email"
          type="email"
          label="Email Address"
          icon={FaEnvelope}
          placeholder="e.g. ada@university.edu"
          value={formData.email}
          onChange={handleChange}
          error={errors.email}
          required
        />

        <div>
          <Label className="mb-2">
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

        <NewPasswordField
          id="add-user-password"
          label="Temporary Password"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
          hideRulesWhenEmpty
        />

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

        <DialogActions onCancel={onClose} loading={loading} loadingLabel="Creating...">
          Create User
        </DialogActions>
      </form>
    </DialogShell>
  );
}
