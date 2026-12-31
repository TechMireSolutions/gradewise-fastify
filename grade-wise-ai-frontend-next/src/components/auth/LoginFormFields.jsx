"use client";

import { pageTitle } from "@/lib/ui.js";
import { Button, FormFieldError, IconField, Label, PasswordInput } from "@/components/ui";
import { FaUser } from "react-icons/fa";

export default function LoginFormFields({ register, errors }) {
  return (
    <>
      <IconField
        id="login-name"
        label="Email or sign-in name"
        icon={FaUser}
        error={errors.signInName?.message}
        placeholder="you@example.com or CITY-1042"
        inputMode="email"
        autoComplete="username"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        {...register("signInName")}
      />

      <div>
        <Label htmlFor="login-password">Password</Label>
        <PasswordInput
          id="login-password"
          {...register("password")}
          autoComplete="current-password"
          error={Boolean(errors.password)}
          aria-errormessage={errors.password ? "login-password-error" : undefined}
          placeholder="Enter your password"
        />
        <FormFieldError id="login-password-error" message={errors.password?.message} />
      </div>
    </>
  );
}

export function LoginSubmitButton({ loading, label = "Sign In", icon: Icon, disabled = false }) {
  return (
    <Button
      type="submit"
      variant="primary"
      disabled={loading || disabled}
      className="w-full"
    >
      {Icon && <Icon />}
      <span>{label}</span>
    </Button>
  );
}

/** Title and subtitle at the top of an auth card. */
export function AuthCardHeader({ title, subtitle }) {
  return (
    <div className="mb-8">
      <h1 className={pageTitle}>{title}</h1>
      {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
