import { z } from "zod";
import { ProviderEnum, PurposeEnum } from "../../ai/constants.js";
import { normalizeEmail } from "../../utils/credentials.js";
import { isMailSetting } from "./mail-account.js";

export const BulkUpdateConfigsSchema = z.object({
  configs: z.array(
    z.object({
      key: z.string().refine((key) => !isMailSetting(key), "Only the super admin changes the mail account"),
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
