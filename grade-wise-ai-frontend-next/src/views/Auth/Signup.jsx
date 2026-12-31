"use client";

import { cn } from "@/lib/cn.js";
import { card, headingGradient, iconBadge } from "@/lib/ui.js";
import Link from "next/link";
import { IconField, NoticeModal, SubmitButton } from "@/components/ui/index.js";
import AuthPageLayout from "@/components/layout/AuthPageLayout.jsx";
import { NewPasswordField, GoogleAuthButton, AuthDivider } from "@/components/auth/index.js";
import LegalNotice from "@/components/auth/LegalNotice.jsx";
import useSignupForm from "@/hooks/useSignupForm.js";
import { FaUser, FaEnvelope, FaUserPlus, FaGraduationCap } from "react-icons/fa";

function Signup() {
  const {
    formData,
    errors,
    loading,
    googleLoading,
    handleChange,
    handleSubmit,
    handleGoogleSignup,
    modal,
    closeModal,
  } = useSignupForm();

  return (
    <AuthPageLayout backLabel="Back to Home">
      <div className={cn(card, "p-5 sm:p-8", "shadow-2xl")}>
        {/* Logo / brand header */}
        <div className="mb-8 text-center">
          <div className={cn("w-16", "h-16", "rounded-2xl", iconBadge, "flex", "items-center", "justify-center", "mx-auto", "mb-4")}>
            <FaGraduationCap className="text-white text-2xl" />
          </div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight mb-1 text-balance">
            Create Student Account
          </h1>
          <p className={cn("text-muted-foreground", "text-sm", "text-pretty")}>
            Join{" "}
            <span className={headingGradient}>Gradewise AI</span>{" "}
            as a student
          </p>
        </div>

        {/* Google Signup */}
        <div className="mb-6">
          <GoogleAuthButton
            onClick={handleGoogleSignup}
            loading={googleLoading}
            disabled={loading}
            text="Continue with Google"
            loadingText="Connecting to Google..."
          />
        </div>

        <AuthDivider />

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <IconField
            id="name"
            name="name"
            label="Full Name"
            icon={FaUser}
            autoComplete="name"
            value={formData.name}
            onChange={handleChange}
            error={errors.name}
            placeholder="Enter your full name"
            required
          />

          <IconField
            id="signup-email"
            name="email"
            type="email"
            label="Email Address"
            icon={FaEnvelope}
            value={formData.email}
            onChange={handleChange}
            error={errors.email}
            placeholder="Enter your email address"
            required
          />

          <NewPasswordField
            id="signup-password"
            value={formData.password}
            onChange={handleChange}
            error={errors.password}
            placeholder="Create a strong password"
          />

          <SubmitButton
            loading={loading}
            disabled={googleLoading}
            loadingText="Creating Account..."
            icon={FaUserPlus}
            className="w-full"
          >
            Create Account
          </SubmitButton>

          <LegalNotice action="creating an account, including with Google" />
        </form>

        {/* Footer */}
        <div className="mt-6 space-y-4">
          <div className="text-center">
            <p className={cn("text-sm", "text-muted-foreground")}>
              Already have an account?{" "}
              <Link
                href="/login"
                className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 font-medium transition-colors duration-150 cursor-pointer"
              >
                Sign in here
              </Link>
            </p>
          </div>

          <div className="bg-input/60 rounded-xl border border-border p-4">
            <p className={cn("text-xs", "text-muted-foreground", "leading-relaxed")}>
              Instructors do not sign up here. If you teach, ask your administrator to create your account.
            </p>
          </div>
        </div>
      </div>

      <NoticeModal modal={modal} onClose={closeModal} />
    </AuthPageLayout>
  );
}

export default Signup;
