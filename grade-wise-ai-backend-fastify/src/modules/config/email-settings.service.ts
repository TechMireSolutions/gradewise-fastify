/** The super admin's settings for the account that sends the emails. */
import { encryptSecret } from "../../utils/crypto.js";
import { checkMailAccount, getEmailStatus, sendTestEmail } from "../../utils/email.js";
import { AppError, ValidationError } from "../../utils/errors.js";
import { saveConfigs } from "./config-store.js";
import type { EmailAccountInput } from "./config.schema.js";
import { getMailAccount, MAIL_ADDRESS_KEY, MAIL_PASSWORD_KEY } from "./mail-account.js";

/** Never returns the password. */
export async function getEmailSettings() {
  const [account, status] = await Promise.all([getMailAccount(), getEmailStatus()]);
  return { address: account?.address ?? null, source: account?.source ?? null, status };
}

/** Saves the account only when Gmail accepts it, so that a typing mistake cannot stop the emails. */
export async function saveEmailAccount({ address, appPassword }: EmailAccountInput, actorId: number) {
  const encrypted = encryptSecret(appPassword);
  const status = await checkMailAccount({ address, password: appPassword });
  if (status === "refused") {
    throw new ValidationError(
      "Gmail did not accept this address and App Password, so nothing was saved. Check both, or create a new App Password."
    );
  }
  if (status !== "working") {
    throw new ValidationError(
      "The server could not connect to Gmail, so nothing was saved. Try again, and check that the server allows outgoing connections on port 465."
    );
  }
  await saveConfigs(
    [
      { key: MAIL_ADDRESS_KEY, value: address },
      { key: MAIL_PASSWORD_KEY, value: encrypted },
    ],
    actorId,
    { action: "email_account_saved" }
  );
  return getEmailSettings();
}

/** Afterwards the account in the server's environment is used, if there is one. */
export async function removeEmailAccount(actorId: number) {
  await saveConfigs(
    [
      { key: MAIL_ADDRESS_KEY, value: "" },
      { key: MAIL_PASSWORD_KEY, value: "" },
    ],
    actorId,
    { action: "email_account_removed" }
  );
  return getEmailSettings();
}

export async function sendTestEmailTo(email: string | null | undefined): Promise<void> {
  if (!email) throw new ValidationError("Your account has no email address.");
  if (!(await getMailAccount())) throw new ValidationError("Save a Gmail account first.");
  try {
    await sendTestEmail(email);
  } catch {
    throw new AppError("EMAIL_NOT_SENT", "The test email was not sent. The server log says why.", 422);
  }
}
