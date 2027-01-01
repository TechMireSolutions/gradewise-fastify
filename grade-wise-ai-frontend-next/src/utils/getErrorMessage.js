/** Text for the codes the sign-in endpoints send in place of a message. */
const CODE_MESSAGES = {
  INVALID_CREDENTIALS: "The sign-in details are incorrect. Check them and try again.",
  ACCOUNT_STOPPED: "This account has been stopped, so you cannot sign in. Your work and results are kept. Ask your administrator to start it again.",
  USE_GOOGLE_SIGNIN: "This account signs in with Google. Use the Google button instead.",
  EMAIL_NOT_VERIFIED: "Verify your email address before signing in.",
  TEMPORARY_PASSWORD_EXPIRED: "This temporary password has expired. Ask whoever gave it to you for a new one.",
  REMEMBERED_SESSION_EXPIRED: "This saved sign-in has expired. Please sign in again.",
};

/**
 * Message to show the user for a failed request or action: the server's own
 * message, else the error's, else `fallback`.
 */
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  const message = error?.response?.data?.message || error?.message || fallback;
  return CODE_MESSAGES[message] ?? message;
}

export const isEmailNotVerified = (error) => error?.response?.data?.message === "EMAIL_NOT_VERIFIED";
