import { z } from "zod";
import { requiredEmailField } from "./fields.js";

/** `bounds`: `{ [name]: { min, max } }` from the server. */
export const getLimitsSchema = (bounds) =>
  z.object(
    Object.fromEntries(
      Object.entries(bounds).map(([name, { min, max }]) => {
        const message = `Enter a whole number from ${min} to ${max}`;
        return [name, z.coerce.number(message).int(message).min(min, message).max(max, message)];
      })
    )
  );

export const contactSchema = z.object({
  supportEmail: requiredEmailField,
  companyName: z.string().trim().min(2, "Enter the name").max(100, "Use at most 100 characters"),
});

const googleKey = z.string().trim().regex(/^[\w-]{20,100}$/, "Copy the whole key from Google");

export const recaptchaSchema = z.object({ siteKey: googleKey, secretKey: googleKey });

export const googleSchema = z.object({
  apiKey: googleKey,
  projectId: z.string().trim().regex(/^[a-z][a-z0-9-]{3,38}[a-z0-9]$/, "Copy the project ID, such as my-school-1234"),
  appId: z.string().trim().regex(/^[\w:]{10,100}$/, "Copy the app ID, such as 1:123456:web:abc123"),
});
