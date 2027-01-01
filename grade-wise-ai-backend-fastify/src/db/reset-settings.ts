/**
 * Removes a group of settings that was saved in the dashboard, so that the server's own values count
 * again: `npm run settings:reset -- recaptcha`. The way back when a setting stops people from signing in.
 */
import "../lib/load-env.js";
import { eq } from "drizzle-orm";
import { removeEmailAccount } from "../modules/config/email-settings.service.js";
import { resetSettings } from "../modules/config/site-settings.service.js";
import { SETTING_GROUPS, type SettingGroup } from "../modules/config/site-settings.js";
import { errorMessage } from "../utils/errors.js";
import { db, users } from "./index.js";

const isGroup = (name: string): name is SettingGroup => Object.hasOwn(SETTING_GROUPS, name);

async function main(): Promise<void> {
  const name = process.argv[2] ?? "";
  if (name !== "email" && !isGroup(name)) {
    throw new Error(`Name one group: ${[...Object.keys(SETTING_GROUPS), "email"].join(", ")}.`);
  }
  const [superAdmin] = await db.select({ id: users.id }).from(users).where(eq(users.role, "super_admin")).limit(1);
  if (!superAdmin) throw new Error("There is no super admin yet.");

  if (name === "email") await removeEmailAccount(superAdmin.id);
  else await resetSettings(name, superAdmin.id, true);
  console.log(`Removed the saved "${name}" settings. The site uses the server's own values within a minute.`);
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(errorMessage(err));
    process.exit(1);
  }
);
