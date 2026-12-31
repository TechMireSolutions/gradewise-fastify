/** Students who have not signed in yet, by the `signInStatus` of the API. Everyone else is not listed here. */
export const SIGN_IN_STATUSES = {
  invite_waiting: { label: "Email waiting to be sent", variant: "warning" },
  invited: { label: "Invited", variant: "info" },
  temporary_password: { label: "Temporary password", variant: "info" },
};
