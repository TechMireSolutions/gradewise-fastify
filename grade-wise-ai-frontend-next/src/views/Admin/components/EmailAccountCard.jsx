"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { FaEnvelope } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { Button, ErrorState, FormDialog, Modal } from "@/components/ui/index.js";
import { fetchEmailAccountAPI, removeEmailAccountAPI, saveEmailAccountAPI, sendTestEmailAPI } from "@/features/admin/api.js";
import { emailAccountSchema } from "@/schemas/emailAccountSchema.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const link = "font-medium text-primary underline underline-offset-2";

function describeAccount({ address, source }) {
  if (!address) return "No Gmail account is set up, so no email can be sent.";
  return source === "saved" ? "Emails are sent from" : "Emails are sent from the account in the server's settings file:";
}

/** Only for the super admin: the Gmail account that sends every email. `onChange` runs after each change. */
export default function EmailAccountCard({ userId, onChange }) {
  const [dialog, setDialog] = useState(null);
  const { data: account, isPending, isFetching, refetch } = useQuery({
    queryKey: ["email-account", userId],
    queryFn: async () => (await fetchEmailAccountAPI()).data.data,
    staleTime: 0,
  });

  const finish = async (message) => {
    setDialog(null);
    toast.success(message);
    await refetch();
    onChange();
  };
  const save = async (values) => {
    await saveEmailAccountAPI(values);
    await finish("Saved. Emails are now sent from this account.");
  };
  const showFailure = (error) => toast.error(getErrorMessage(error));
  const remove = useMutation({ mutationFn: removeEmailAccountAPI, onSuccess: () => finish("The account was removed."), onError: showFailure });
  const sendTest = useMutation({ mutationFn: sendTestEmailAPI, onSuccess: ({ data }) => toast.success(data.message), onError: showFailure });

  return (
    <section aria-labelledby="email-account-title" className={cn(card, "mb-8 p-5 sm:p-6")}>
      <h2 id="email-account-title" className="flex items-center gap-2 text-base font-semibold text-foreground">
        <FaEnvelope className="size-4 text-primary" aria-hidden="true" />
        Email account
      </h2>
      {isPending ? (
        <p className="mt-2 text-sm text-muted-foreground">Loading...</p>
      ) : !account ? (
        <ErrorState title="Could not load the email account" onRetry={refetch} retrying={isFetching} />
      ) : (
        <>
          <p className="mt-2 text-sm text-secondary-foreground text-pretty">
            {describeAccount(account)} {account.address && <strong className="break-all text-foreground">{account.address}</strong>}
          </p>
          <p className="mt-1 text-xs text-muted-foreground text-pretty">
            Only you see and change this. Whoever can open this mailbox can read the password reset links it sends.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button type="button" onClick={() => setDialog("edit")}>
              {account.address ? "Change account" : "Set up email"}
            </Button>
            {account.address && (
              <Button type="button" variant="secondary" onClick={() => sendTest.mutate()} disabled={sendTest.isPending}>
                {sendTest.isPending ? "Sending..." : "Send me a test email"}
              </Button>
            )}
            {account.source === "saved" && (
              <Button type="button" variant="secondary" onClick={() => setDialog("remove")}>
                Remove
              </Button>
            )}
          </div>
        </>
      )}

      {dialog === "edit" && (
        <FormDialog
          title="Email account"
          subtitle="The Gmail account that sends sign-up, password reset and invitation emails."
          icon={<FaEnvelope aria-hidden="true" />}
          fields={[
            { name: "address", label: "Gmail address", type: "email" },
            {
              name: "appPassword",
              label: "App Password",
              type: "password",
              autoComplete: "new-password",
              placeholder: "16 letters from Google",
              hint: "Not the normal Gmail password. It is stored encrypted and never shown again.",
            },
          ]}
          schema={emailAccountSchema}
          initialValues={{ address: account.address ?? "", appPassword: "" }}
          submitLabel="Check and save"
          onSubmit={save}
          onClose={() => setDialog(null)}
        >
          <ol className="list-decimal space-y-1 ps-5 text-sm text-muted-foreground">
            <li>
              Turn on 2-Step Verification in{" "}
              <a href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer" className={link}>
                Google Security
              </a>
              .
            </li>
            <li>
              Create a password in{" "}
              <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className={link}>
                Google App Passwords
              </a>{" "}
              and paste it here.
            </li>
          </ol>
        </FormDialog>
      )}
      <Modal
        isOpen={dialog === "remove"}
        onClose={() => setDialog(null)}
        onConfirm={() => remove.mutate()}
        type="warning"
        title="Remove this email account?"
        confirmText="Remove"
        loading={remove.isPending}
      >
        Without another account in the server&apos;s settings file, nobody gets sign-up, password reset or invitation emails.
      </Modal>
    </section>
  );
}
