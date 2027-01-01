import { FaClipboardList, FaClock, FaShieldAlt } from "react-icons/fa";
import { QUESTION_TYPES } from "@/config/questionTypes/index.js";
import { getExamsSchema, getNumbersSchema } from "@/schemas/siteSettingsSchemas.js";
import { getReportLabels } from "@/utils/reportLabels.js";

const QUESTION_TYPE_FIELDS = Object.entries(QUESTION_TYPES).flatMap(([type, { settingsName }]) => [
  [`${settingsName}Seconds`, `${getReportLabels("en")[type]}, time`, "second"],
  [`${settingsName}Marks`, `${getReportLabels("en")[type]}, marks`, null],
]);

/** The cards of numbers on the Settings page. `fields` is `[name, label, unit]`. */
export const NUMBER_CARDS = {
  limits: {
    title: "Limits and times",
    icon: FaClock,
    description: "New times count for new sign-ins, links and passwords. Those already given keep their time.",
    advice: "Gmail sends about 500 emails a day. Leave some for password resets.",
    resetWarning: "All values of this card go back to those of the server. Sign-ins, links and passwords already given keep their time.",
    getSchema: getNumbersSchema,
    fields: [
      ["invitationsPerDay", "Invitation emails a day", null],
      ["newStudentsPerDay", "New students a day, per person", null],
      ["sessionHours", "Sign-in lasts", "hour"],
      ["idleMinutes", "Sign out after no activity for", "minute"],
      ["rememberDays", "One-click sign-in lasts", "day"],
      ["temporaryPasswordDays", "Temporary passwords work for", "day"],
      ["invitationDays", "Invitation links work for", "day"],
      ["resetLinkHours", "Password reset links work for", "hour"],
      ["draftDays", "Unfinished assessments are kept for", "day"],
    ],
  },
  protection: {
    title: "Sign-in protection",
    icon: FaShieldAlt,
    description: "How many tries count as normal within 15 minutes. All computers of a school often share one internet address.",
    advice: "Higher numbers let a whole class sign in at once. Lower numbers stop people who guess passwords.",
    resetWarning: "All values of this card go back to the usual ones.",
    getSchema: getNumbersSchema,
    fields: [
      ["triesPerAccount", "Password tries per account", null],
      ["signInsPerAddress", "Password sign-ins per address", null],
      ["quickSignInsPerAddress", "Google and one-click sign-ins per address", null],
      ["signUpsPerAddress", "New accounts per address", null],
      ["captchaPercent", "reCAPTCHA must be this sure it is a person", "percent"],
    ],
  },
  exams: {
    title: "Exams",
    icon: FaClipboardList,
    description: "What a new assessment starts with. Teachers can change it in each one, and existing assessments stay as they are.",
    advice: "The last two count at once for all results and running exams.",
    resetWarning: "New assessments start with the usual values again. Existing assessments stay as they are.",
    getSchema: getExamsSchema,
    fields: [
      ...QUESTION_TYPE_FIELDS,
      ["wrongAnswerMarks", "Marks lost for a wrong answer", null],
      ["attempts", "Attempts", null],
      ["passPercent", "Pass mark of a subject", "percent"],
      ["weakPercent", "A student may need help below", "percent"],
      ["graceSeconds", "Late answers are accepted for", "second"],
    ],
  },
};
