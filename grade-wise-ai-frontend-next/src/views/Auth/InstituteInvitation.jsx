"use client";

import Link from "next/link";
import { FaCheckCircle, FaUniversity } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { btn, card } from "@/lib/ui.js";
import { ConfirmPasswordField, NewPasswordField } from "@/components/auth/index.js";
import { AuthCardHeader } from "@/components/auth/LoginFormFields.jsx";
import AuthPageLayout from "@/components/layout/AuthPageLayout.jsx";
import { ErrorState, FormFieldError, LoadingSpinner, SubmitButton } from "@/components/ui/index.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { INSTITUTE_ROLE_LABELS } from "@/utils/institutes.js";
import useInstituteInvitation from "./hooks/useInstituteInvitation.js";

function JoinForm({ invitation, form }) {
  const { instituteName, name, email, role, needsPassword } = invitation;
  const { formData, errors, handleChange, handleSubmit, isJoining, failure } = form;
  return (
    <>
      <AuthCardHeader
        title={
          <>
            Join <bdi>{instituteName}</bdi>
          </>
        }
        subtitle={`${name}, you are invited as ${INSTITUTE_ROLE_LABELS[role].toLowerCase()}.`}
      />
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <p className="text-sm text-secondary-foreground text-pretty">
          {needsPassword
            ? "Choose the password for your account "
            : "You already have an account. Keep signing in with the same password and "}
          <span className="break-all font-medium text-foreground">{email}</span>.
        </p>
        {needsPassword && (
          <>
            {/* Lets password managers save the new password for the right account. */}
            <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
            <NewPasswordField id="password" value={formData.password} onChange={handleChange} error={errors.password} />
            <ConfirmPasswordField
              value={formData.confirmPassword}
              password={formData.password}
              onChange={handleChange}
              error={errors.confirmPassword}
              required
            />
          </>
        )}
        <FormFieldError message={failure} />
        <SubmitButton loading={isJoining} loadingText="Joining..." icon={FaUniversity} className="w-full">
          Join institute
        </SubmitButton>
      </form>
    </>
  );
}

function Joined({ joined }) {
  return (
    <div className="text-center" role="status">
      <FaCheckCircle className="mx-auto mb-4 text-3xl text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
      <AuthCardHeader
        title="You have joined"
        subtitle={
          <>
            Sign in as <span className="break-all font-medium text-foreground">{joined.email}</span> to open{" "}
            <bdi>{joined.instituteName}</bdi>.
          </>
        }
      />
      <Link href="/login" className={cn(btn.primary, "w-full")}>
        Go to sign in
      </Link>
    </div>
  );
}

/** Opened from the email that invites someone to the staff of an institute. */
export default function InstituteInvitation() {
  const form = useInstituteInvitation();
  const { query, joined } = form;

  return (
    <AuthPageLayout backTo="/login" backLabel="Go to sign in">
      {query.isError ? (
        <ErrorState
          title="This invitation cannot be used"
          message={getErrorMessage(query.error)}
          // Only a problem on the way can go away by itself. The server's answer stays the same.
          onRetry={query.error.status === 410 ? undefined : query.refetch}
          retrying={query.isFetching}
        />
      ) : (
        <div className={cn(card, "p-5 sm:p-8")}>
          {joined ? (
            <Joined joined={joined} />
          ) : query.isPending ? (
            <div className="py-8">
              <LoadingSpinner size="lg" />
            </div>
          ) : (
            <JoinForm invitation={query.data} form={form} />
          )}
        </div>
      )}
    </AuthPageLayout>
  );
}
