"use client";

import { useState } from "react";
import { FaKey } from "react-icons/fa";
import useUnsavedChanges from "@/hooks/useUnsavedChanges.js";
import { Button, DialogShell } from "@/components/ui/index.js";
import TemporaryPasswords from "./TemporaryPasswords.jsx";
import UnsavedPasswordsModal from "./UnsavedPasswordsModal.jsx";

/** The password of a student who was just added without email. Show it only while it is open. */
export default function NewPasswordDialog({ credentials, onClose }) {
  const [isSaved, setIsSaved] = useState(false);
  const leaving = useUnsavedChanges(!isSaved);
  const [{ name, signInName }] = credentials;
  return (
    <>
      <DialogShell
        isOpen
        onClose={() => leaving.guard(onClose)}
        title="Hand out the password"
        subtitle={`${name} signs in as ${signInName}.`}
        icon={<FaKey aria-hidden="true" />}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-5 p-4 sm:p-6">
          <TemporaryPasswords credentials={credentials} isSaved={isSaved} onSaved={() => setIsSaved(true)} />
          <div className="flex justify-end">
            <Button type="button" variant="secondary" onClick={() => leaving.guard(onClose)}>
              Done
            </Button>
          </div>
        </div>
      </DialogShell>
      <UnsavedPasswordsModal changes={leaving} />
    </>
  );
}
