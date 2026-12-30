/**
 * Message to show the user for a failed request or action: the server's own
 * message, else the error's, else `fallback`.
 */
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  return error?.response?.data?.message || error?.message || fallback;
}
