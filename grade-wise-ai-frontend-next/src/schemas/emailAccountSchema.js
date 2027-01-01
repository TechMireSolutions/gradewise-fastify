import { z } from "zod";
import { requiredEmailField } from "./fields.js";

/** Google shows the 16 letters in four groups, so spaces are fine. */
export const emailAccountSchema = z.object({
  address: requiredEmailField,
  appPassword: z
    .string()
    .min(1, "Enter the App Password")
    .refine(
      (value) => /^[a-z]{16}$/i.test(value.replace(/\s/g, "")),
      "An App Password has 16 letters. The normal Gmail password does not work."
    ),
});
