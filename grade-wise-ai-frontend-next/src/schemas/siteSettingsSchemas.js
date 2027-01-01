import { z } from "zod";
import { hasTwoDecimals } from "../config/assessmentRules.js";
import { QUESTION_TYPES } from "../config/questionTypes/index.js";
import { getReportLabels } from "../utils/reportLabels.js";
import { requiredEmailField } from "./fields.js";

/** `bounds`: `{ [name]: { min, max, decimals } }` from the server. */
export const getNumbersSchema = (bounds) =>
  z.object(
    Object.fromEntries(
      Object.entries(bounds).map(([name, { min, max, decimals }]) => {
        const message = `Enter a ${decimals ? "" : "whole "}number from ${min} to ${max}`;
        const number = z.string().trim().min(1, message).pipe(z.coerce.number(message).min(min, message).max(max, message));
        return [name, decimals ? number.refine(hasTwoDecimals, "Use at most two decimals") : number.refine(Number.isInteger, message)];
      })
    )
  );

const inWords = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** The types whose wrong answers can cost marks in a new assessment. */
const PENALTY_TYPES = Object.entries(QUESTION_TYPES).filter(([, { isMarkedByAi }]) => !isMarkedByAi?.());

/** The same rule as on the server: no new question may start with marks that cannot be saved. */
export const getExamsSchema = (bounds) =>
  getNumbersSchema(bounds).refine(
    (exams) => PENALTY_TYPES.every(([, { settingsName }]) => exams.wrongAnswerMarks <= exams[`${settingsName}Marks`]),
    {
      path: ["wrongAnswerMarks"],
      message: `Not more than the marks for ${inWords.format(PENALTY_TYPES.map(([type]) => getReportLabels("en")[type].toLowerCase()))}`,
    }
  );

export const contactSchema = z.object({
  siteName: z
    .string()
    .trim()
    .min(2, "Enter the name")
    .max(40, "Use at most 40 characters")
    .regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .&'’-]*$/u, "Use letters, numbers and spaces"),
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
