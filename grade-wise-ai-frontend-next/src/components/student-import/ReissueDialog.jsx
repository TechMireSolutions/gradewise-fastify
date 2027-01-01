"use client";

import { useState } from "react";
import { FaKey } from "react-icons/fa";
import { reissueSignInApi } from "@/features/students/api.js";
import usePublicSettings from "@/hooks/usePublicSettings.js";
import useUnsavedChanges from "@/hooks/useUnsavedChanges.js";
import { Button, DialogActions, DialogShell, FormFieldError } from "@/components/ui/index.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { countStudents, MAX_IMPORT_STUDENTS } from "@/utils/studentImport.js";
import { inWords } from "@/utils/inWords.js";
import InvitationsNote from "./InvitationsNote.jsx";
import SignInMethodField from "./SignInMethodField.jsx";
import TemporaryPasswords from "./TemporaryPasswords.jsx";
import UnsavedPasswordsModal from "./UnsavedPasswordsModal.jsx";

/**
 * Gives `students` who never signed in a new link or temporary password. `instituteId` is for those
 * an institute registered. Those without email always get a password, and may have signed in before. Show it only while it is open.
 */
export default function ReissueDialog({ students, instituteId, onClose, onReissued }) {
  const hasNoEmail = students.every(({ email }) => !email);
  const [signInMethod, setSignInMethod] = useState(
    hasNoEmail || students[0].signInStatus === "temporary_password" ? "temporary_password" : "invite"
  );
  const { temporaryPasswordDays } = usePublicSettings().times;
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [isSaved, setIsSaved] = useState(false);
  const leaving = useUnsavedChanges(Boolean(result?.credentials.length) && !isSaved);

  const batch = students.slice(0, MAX_IMPORT_STUDENTS);
  const who = batch.length === 1 ? batch[0].name : countStudents(batch.length);

  const handleConfirm = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data } = await reissueSignInApi(batch.map(({ id }) => id), signInMethod, instituteId);
      setResult(data.data);
      onReissued();
    } catch (err) {
      setError(getErrorMessage(err, "Nothing was changed. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <DialogShell
        isOpen
        onClose={() => leaving.guard(onClose)}
        title="New way to sign in"
        subtitle={`For ${who}. The old link or password stops working.`}
        icon={<FaKey aria-hidden="true" />}
        maxWidth="max-w-2xl"
        preventClose={isLoading}
      >
        <div className="@container space-y-5 p-4 sm:p-6">
          {result ? (
            <>
              {result.skipped > 0 && (
                <p className="text-sm text-muted-foreground">
                  {countStudents(result.skipped)} left out, because they have signed in meanwhile.
                </p>
              )}
              {result.credentials.length > 0 && (
                <TemporaryPasswords credentials={result.credentials} isSaved={isSaved} onSaved={() => setIsSaved(true)} />
              )}
              {signInMethod === "invite" && <InvitationsNote count={result.invited} later={result.invitationsLater} />}
              <div className="flex justify-end">
                <Button type="button" variant="secondary" onClick={() => leaving.guard(onClose)}>
                  Done
                </Button>
              </div>
            </>
          ) : (
            <>
              {hasNoEmail ? (
                <p className="text-sm text-foreground text-pretty">
                  You download a temporary password and hand it out. It works for {inWords(temporaryPasswordDays, "day")}, and {who} chooses a new one at the
                  next sign-in. Anyone signed in to the account now is signed out.
                </p>
              ) : (
                <SignInMethodField value={signInMethod} onChange={setSignInMethod} disabled={isLoading} />
              )}
              {students.length > batch.length && (
                <p className="text-sm text-muted-foreground">
                  This covers the first {batch.length} of {students.length} students. Repeat it for the rest.
                </p>
              )}
              <FormFieldError message={error} />
              <DialogActions onCancel={onClose} onConfirm={handleConfirm} loading={isLoading} loadingLabel="Working...">
                {signInMethod === "invite" ? "Send link" : "Make password"}
              </DialogActions>
            </>
          )}
        </div>
      </DialogShell>
      <UnsavedPasswordsModal changes={leaving} />
    </>
  );
}
