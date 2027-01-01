import { z } from "zod";
import { isAiSetting, ProviderEnum, PurposeEnum } from "../../ai/constants.js";
import { normalizeEmail } from "../../utils/credentials.js";
import { LIMIT_NAMES, LIMITS, SETTING_GROUPS, type LimitName, type SettingGroup } from "./site-settings.js";

export const BulkUpdateConfigsSchema = z.object({
  configs: z.array(
    z.object({
      key: z.string().refine(isAiSetting, "This is not an AI setting"),
      value: z.string(),
    })
  ),
});

export const AddAiKeysSchema = z.object({
  provider: ProviderEnum,
  purpose: PurposeEnum,
  keys: z.array(z.string().min(1)),
  model: z.string().min(1).optional(),
});

export const SetProviderModelSchema = z.object({
  provider: ProviderEnum,
  purpose: PurposeEnum,
  model: z.string().min(1),
});

export const DeleteAiKeySchema = z.object({
  provider: ProviderEnum,
  purpose: PurposeEnum,
  keyIndex: z.number().int().min(0),
});

export const TestAiKeySchema = z.object({
  provider: ProviderEnum,
  purpose: PurposeEnum,
  keyIndex: z.number().int().min(0),
});

export const TestInlineAiKeySchema = z.object({
  provider: ProviderEnum,
  apiKey: z.string().min(1),
  model: z.string().optional(),
});

export const FetchProviderModelsSchema = z.object({
  provider: ProviderEnum,
  apiKey: z.string().optional(),
  purpose: PurposeEnum.optional(),
  keyIndex: z.number().int().min(0).optional(),
});

const BYOK_MODES = ["disabled", "optional", "required"] as const;
export const ByokModeEnum = z.enum(BYOK_MODES);
export type ByokMode = z.infer<typeof ByokModeEnum>;
export const ByokPolicySchema = z.object({
  instructor: ByokModeEnum,
  student: ByokModeEnum,
});

export const EmailAccountSchema = z.object({
  address: z.string().trim().email().max(254).transform(normalizeEmail),
  /** Google shows it in four groups, so it is often pasted with spaces. */
  appPassword: z
    .string()
    .max(100)
    .transform((value) => value.replace(/\s/g, ""))
    .refine((value) => /^[a-z]{16}$/i.test(value), "An App Password has 16 letters. The normal Gmail password does not work."),
});
export type EmailAccountInput = z.infer<typeof EmailAccountSchema>;

export const LimitsSchema = z.object(
  Object.fromEntries(LIMIT_NAMES.map((name) => [name, z.number().int().min(LIMITS[name].min).max(LIMITS[name].max)])) as Record<
    LimitName,
    z.ZodNumber
  >
);
export type LimitsInput = z.infer<typeof LimitsSchema>;

export const ContactSchema = z.object({
  supportEmail: z.string().trim().email().max(254),
  companyName: z.string().trim().min(2).max(100),
});
export type ContactInput = z.infer<typeof ContactSchema>;

const googleKey = z.string().trim().regex(/^[\w-]{20,100}$/, "This does not look like a key from Google");

export const RecaptchaSchema = z.object({ siteKey: googleKey, secretKey: googleKey, token: z.string().min(1).max(10_000) });
export type RecaptchaInput = z.infer<typeof RecaptchaSchema>;

export const GoogleSchema = z.object({
  apiKey: googleKey,
  projectId: z.string().trim().regex(/^[a-z][a-z0-9-]{3,38}[a-z0-9]$/, "This does not look like a Firebase project ID"),
  appId: z.string().trim().regex(/^[\w:]{10,100}$/, "This does not look like a Firebase app ID"),
  idToken: z.string().min(1).max(10_000),
});
export type GoogleInput = z.infer<typeof GoogleSchema>;

export const SettingGroupSchema = z.object({
  group: z.enum(Object.keys(SETTING_GROUPS) as [SettingGroup, ...SettingGroup[]]),
});
