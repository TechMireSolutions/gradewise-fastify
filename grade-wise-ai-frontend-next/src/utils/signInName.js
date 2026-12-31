/** What someone signs in with: their email address or, without one, a name such as "CITY-1042". */
export const getSignInName = (person) => person?.email || person?.signInName || "";
