/** The Gmail account that sends every email. */
import { inArray } from "drizzle-orm";
import { db, systemConfigs } from "../../db/index.js";
import { decryptSecret } from "../../utils/crypto.js";
import { errorMessage } from "../../utils/errors.js";

/** Names of the settings. Only the super admin changes them, never the general settings route. */
export const MAIL_ADDRESS_KEY = "EMAIL_USER";
export const MAIL_PASSWORD_KEY = "EMAIL_PASS";
export const isMailSetting = (key: string): boolean => key === MAIL_ADDRESS_KEY || key === MAIL_PASSWORD_KEY;

export interface MailAccount {
  address: string;
  password: string;
  /** `saved` in the dashboard, or from the `server`'s environment. */
  source: "saved" | "server";
}

/**
 * The account saved in the dashboard, else the one in the server's environment. Read for every
 * email, because the worker is another process and must notice a change too.
 */
export async function getMailAccount(): Promise<MailAccount | null> {
  const rows = await db
    .select({ key: systemConfigs.configKey, value: systemConfigs.configValue })
    .from(systemConfigs)
    .where(inArray(systemConfigs.configKey, [MAIL_ADDRESS_KEY, MAIL_PASSWORD_KEY]));
  const saved = Object.fromEntries(rows.map(({ key, value }) => [key, value]));
  const savedAddress = saved[MAIL_ADDRESS_KEY];
  const savedPassword = saved[MAIL_PASSWORD_KEY];
  if (savedAddress && savedPassword) {
    try {
      return { address: savedAddress, password: decryptSecret(savedPassword), source: "saved" };
    } catch (err) {
      console.error("[Email] The saved App Password cannot be read:", errorMessage(err));
    }
  }

  const address = process.env["EMAIL_USER"];
  const password = process.env["EMAIL_PASS"];
  return address && password ? { address, password, source: "server" } : null;
}
