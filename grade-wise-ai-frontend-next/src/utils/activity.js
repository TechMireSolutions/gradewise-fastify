import { ROLE_LABELS } from "./roleDisplay.js";

const PURPOSES = { text: "writing questions", pdf: "reading PDFs", grading: "grading" };
const KEY_MODES = { optional: "optional", required: "required", disabled: "not allowed" };

const SETTING_GROUPS = { limits: "limits and times", protection: "sign-in protection", exams: "exams", contact: "name and contact details", recaptcha: "reCAPTCHA keys", google: "Google sign-in" };

const keysFor = ({ provider, purpose }) => `${provider} (${PURPOSES[purpose] ?? purpose})`;

/** What each entry of the activity log says after the name of the person who did it. */
const SENTENCES = {
  user_created: ({ targetName, details }) => `added ${targetName} as ${ROLE_LABELS[details.role] ?? details.role}`,
  role_changed: ({ targetName, details }) =>
    `changed the role of ${targetName} from ${ROLE_LABELS[details.from] ?? details.from} to ${ROLE_LABELS[details.to] ?? details.to}`,
  user_stopped: ({ targetName }) => `stopped the account of ${targetName}`,
  user_started: ({ targetName }) => `started the account of ${targetName} again`,
  user_erased: () => "erased the personal data of a user",
  super_admin_handed_over: ({ targetName }) => `handed the super admin role over to ${targetName}`,
  ai_keys_added: ({ details }) =>
    details.count === 0
      ? `saved AI keys for ${keysFor(details)} that were already there`
      : `added ${details.count} AI ${details.count === 1 ? "key" : "keys"} for ${keysFor(details)}`,
  ai_key_removed: ({ details }) => `removed an AI key for ${keysFor(details)}`,
  ai_model_changed: ({ details }) => `chose the model ${details.model} for ${keysFor(details)}`,
  ai_settings_changed: ({ details }) => `changed the AI settings ${details.settings}`,
  ai_key_policy_changed: ({ details }) =>
    `set own AI keys to ${KEY_MODES[details.instructor]} for instructors and ${KEY_MODES[details.student]} for students`,
  email_account_saved: () => "changed the account that sends the emails",
  email_account_removed: () => "removed the account that sends the emails",
  settings_saved: ({ details }) => `changed the settings for ${SETTING_GROUPS[details.group] ?? details.group}`,
  settings_reset: ({ details }) => `went back to the default ${SETTING_GROUPS[details.group] ?? details.group}`,
  institute_created: ({ details }) => `created the institute ${details.institute} (${details.code})`,
  institute_deleted: ({ details }) => `deleted the institute ${details.institute} (${details.code})`,
};

/** An entry in words. One of a kind this version does not know yet shows its plain name. */
export const describeActivity = (entry) => SENTENCES[entry.action]?.(entry) ?? entry.action.replaceAll("_", " ");
