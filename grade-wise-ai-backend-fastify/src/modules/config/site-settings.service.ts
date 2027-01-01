/** The super admin's Settings page, apart from the mail account (`email-settings.service.ts`). */
import { eq, isNotNull } from "drizzle-orm";
import { users, type User } from "../../db/schema.js";
import { checkCaptcha } from "../../utils/captcha.js";
import { normalizeEmail } from "../../utils/credentials.js";
import { encryptSecret, verifyGoogleIdToken } from "../../utils/crypto.js";
import { ConflictError, NotFoundError, ValidationError } from "../../utils/errors.js";
import { findUserById, type Transaction } from "../auth/user-accounts.js";
import type { ContactInput, GoogleInput, RecaptchaInput } from "./config.schema.js";
import { getConfigs } from "./config-cache.js";
import { saveConfigs } from "./config-store.js";
import {
  CONTACT_KEYS,
  getGoogleProjectId,
  getPublicSettings,
  GOOGLE_KEYS,
  type NumberGroup,
  type NumbersOf,
  numberSettings,
  readNumbers,
  RECAPTCHA_KEYS,
  serverGoogleProjectId,
  SETTING_GROUPS,
  type SettingGroup,
} from "./site-settings.js";

function describeNumbers(configs: Record<string, string>, group: NumberGroup) {
  return {
    values: readNumbers(configs, group),
    bounds: Object.fromEntries(numberSettings(group).map(([name, { min, max, decimals = 0 }]) => [name, { min, max, decimals }])),
    isSaved: SETTING_GROUPS[group].some((key) => configs[key]),
  };
}

/** Everything the page shows. Of the secret key only whether there is one. */
export async function getSiteSettings() {
  const configs = await getConfigs();
  const { contact, recaptchaSiteKey, google } = await getPublicSettings();
  return {
    limits: describeNumbers(configs, "limits"),
    protection: describeNumbers(configs, "protection"),
    exams: describeNumbers(configs, "exams"),
    contact: { values: contact, isSaved: SETTING_GROUPS.contact.some((key) => configs[key]) },
    recaptcha: { siteKey: recaptchaSiteKey, isSaved: recaptchaSiteKey !== null, isOnServer: Boolean(process.env["RECAPTCHA_SECRET_KEY"]) },
    google: { projectId: google?.projectId ?? serverGoogleProjectId(), isSaved: google !== null, isOnServer: serverGoogleProjectId() !== null },
  };
}

const saved = (group: SettingGroup) => ({ action: "settings_saved", details: { group } }) as const;

const toRows = <Name extends string>(keys: Record<Name, string>, values: Record<Name, string>) =>
  (Object.keys(keys) as Name[]).map((name) => ({ key: keys[name], value: values[name] }));

export const saveNumbers = <Group extends NumberGroup>(group: Group, values: NumbersOf<Group>, actorId: number): Promise<void> =>
  saveConfigs(
    numberSettings(group).map(([name, { key }]) => ({ key, value: String(values[name as keyof NumbersOf<Group>]) })),
    actorId,
    saved(group)
  );

export const saveContact = (contact: ContactInput, actorId: number): Promise<void> =>
  saveConfigs(toRows(CONTACT_KEYS, contact), actorId, saved("contact"));

/** `token` was made with the new site key. Wrong keys would lock everyone out, so a pair that fails is not saved. */
export async function saveRecaptcha({ siteKey, secretKey, token }: RecaptchaInput, actorId: number): Promise<void> {
  const encrypted = encryptSecret(secretKey);
  const result = await checkCaptcha(token, secretKey);
  if (!result.success) {
    throw new ValidationError("Google did not accept these keys, so nothing was saved. Check that both belong to the same site.");
  }
  if (result.score === undefined) {
    throw new ValidationError("These keys are not for reCAPTCHA v3, so nothing was saved. Create keys of the type “score based (v3)”.");
  }
  await saveConfigs(toRows(RECAPTCHA_KEYS, { siteKey, secretKey: encrypted }), actorId, saved("recaptcha"));
}

// ─── Google sign-in ───────────────────────────────────────────────────────────

/**
 * Google ids differ in every Firebase project, so the old ones would refuse everybody.
 * `googleAuthService` links each account again by the address that Google has verified.
 */
const unlinkGoogleAccounts = (trx: Transaction) =>
  trx.update(users).set({ uid: null, updatedAt: new Date() }).where(isNotNull(users.uid));

async function loadRequester(actorId: number): Promise<User> {
  const requester = await findUserById(actorId);
  if (!requester) throw new NotFoundError("User");
  return requester;
}

/**
 * `idToken` comes from a sign-in through the new project, which proves that it works. Returns the
 * super admin's account: when they use Google themselves, their session has to be opened again.
 */
export async function saveGoogle({ idToken, ...project }: GoogleInput, actorId: number): Promise<User> {
  const [requester, currentProjectId] = await Promise.all([loadRequester(actorId), getGoogleProjectId()]);
  let google;
  try {
    google = await verifyGoogleIdToken(idToken, project.projectId);
  } catch {
    throw new ValidationError("The sign-in did not come from this Firebase project, so nothing was saved. Check the project ID and the API key.");
  }
  const needsGoogle = !requester.password;
  if (needsGoogle && normalizeEmail(google.email) !== requester.email) {
    throw new ValidationError("Use your own Google account for this check, because you sign in with it yourself. Nothing was saved.");
  }

  await saveConfigs(toRows(GOOGLE_KEYS, project), actorId, saved("google"), async (trx) => {
    if (project.projectId === currentProjectId) return;
    await unlinkGoogleAccounts(trx);
    if (needsGoogle) await trx.update(users).set({ uid: google.uid }).where(eq(users.id, actorId));
  });
  return loadRequester(actorId);
}

// ─── Back to the default ──────────────────────────────────────────────────────

/** `isOnServer`: done with the command on the server, for when nobody can sign in any more. */
export async function resetSettings(group: SettingGroup, actorId: number, isOnServer = false): Promise<void> {
  const isProjectChange = group === "google" && (await getGoogleProjectId()) !== serverGoogleProjectId();
  if (isProjectChange && !isOnServer && !(await loadRequester(actorId)).password && !serverGoogleProjectId()) {
    throw new ConflictError("The server has no Google project of its own, so you could not sign in any more. Set a password first.");
  }
  await saveConfigs(
    SETTING_GROUPS[group].map((key) => ({ key, value: "" })),
    actorId,
    { action: "settings_reset", details: { group } },
    isProjectChange ? async (trx) => void (await unlinkGoogleAccounts(trx)) : undefined
  );
}
