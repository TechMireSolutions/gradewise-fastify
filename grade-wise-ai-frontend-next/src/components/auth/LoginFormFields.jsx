"use client";

import { cn } from "@/lib/cn.js";
import { headingGradient, iconBadge, iconBadgeTeal } from "@/lib/ui.js";
import { Button, FormFieldError, IconField, Label, PasswordInput } from "@/components/ui";
import { FaEnvelope } from "react-icons/fa";

export default function LoginFormFields({ register, errors }) {
  return (
    <>
      <IconField
        id="login-email"
        type="email"
        label="Email Address"
        icon={FaEnvelope}
        error={errors.email?.message}
        placeholder="Enter your email address"
        {...register("email")}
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

/** Icon, title and subtitle at the top of an auth card. `compact` is for the password pages. */
export function AuthCardHeader({ icon: Icon, title, subtitle, compact = false }) {
  return (
    <div className="mb-8 text-center">
      <div className={cn(compact ? cn(iconBadge, "p-3.5 w-fit") : cn(iconBadgeTeal, "w-16 h-16"), "mx-auto mb-5")}>
        <Icon className="text-white text-2xl" aria-hidden="true" />
      </div>
      <h1 className={cn("font-bold tracking-tight", compact ? "text-2xl text-foreground" : "text-3xl mb-1")}>
        {compact ? title : <span className={headingGradient}>{title}</span>}
      </h1>
      {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
