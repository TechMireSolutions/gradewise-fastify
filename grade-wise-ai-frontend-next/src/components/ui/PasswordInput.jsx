"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { FaLock, FaEye, FaEyeSlash } from "react-icons/fa";
import Input from "./Input.jsx";

export default function PasswordInput({
  id,
  name = "password",
  value,
  onChange,
  error = false,
  className = "",
  placeholder = "Enter password",
  autoComplete = "current-password",
  autoCorrect = "off",
  autoCapitalize = "none",
  spellCheck = false,
  required = false,
  leftIcon: LeftIcon = FaLock,
  showLabel = "Show password",
  hideLabel = "Hide password",
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative">
      {LeftIcon && (
        <LeftIcon
          className={cn(
            "absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none z-10"
          )}
          aria-hidden="true"
        />
      )}
      <Input
        id={id}
        name={name}
        type={showPassword ? "text" : "password"}
        hasIcon={Boolean(LeftIcon)}
        {...(value !== undefined ? { value } : {})}
        onChange={onChange}
        error={error}
        autoComplete={autoComplete}
        autoCorrect={autoCorrect}
        autoCapitalize={autoCapitalize}
        spellCheck={spellCheck}
        placeholder={placeholder}
        required={required}
        className={cn("pe-12", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setShowPassword((prev) => !prev)}
        className={cn(
          "absolute end-1 top-1/2 -translate-y-1/2 min-h-11 min-w-11 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors duration-150 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 dark:focus-visible:ring-teal-400"
        )}
        aria-label={showPassword ? hideLabel : showLabel}
        aria-pressed={showPassword}
      >
        {showPassword ? (
          <FaEyeSlash className="w-4 h-4" aria-hidden="true" />
        ) : (
          <FaEye className="w-4 h-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
