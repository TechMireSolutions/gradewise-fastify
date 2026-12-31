/**
 * Remembered accounts for quick sign-in on the login page.
 *
 * Only display details are kept in localStorage (id, name, sign-in name, avatar,
 * provider). The ability to sign back in lives in an httpOnly cookie set by
 * the backend, so nothing here can be used to open a session on its own.
 */

import { getSignInName } from "../../utils/signInName.js";

const STORAGE_KEY = "gradewise_remembered_accounts";
const MAX_ACCOUNTS = 4;

/** Keeps only the fields the account picker needs. */
export function toRememberedAccount(user) {
  const id = Number(user?.id ?? user?._id);
  const signInName = getSignInName(user);
  if (!signInName || !Number.isInteger(id) || id <= 0) return null;

  return {
    id,
    name: user.name || user.displayName || signInName.split("@")[0],
    signInName,
    avatar: user.avatar || user.photoURL || null,
    provider: user.provider || "manual",
    lastLogin: Number(user.lastLogin) || Date.now(),
  };
}

function writeAccounts(accounts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

export function getRememberedAccounts() {
  if (typeof window === "undefined") return [];

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const accounts = parsed.map(toRememberedAccount).filter(Boolean);
    // Rewrite older entries that stored a full user snapshot.
    if (JSON.stringify(accounts) !== raw) writeAccounts(accounts);
    return accounts;
  } catch (error) {
    console.warn("Failed to retrieve remembered accounts:", error);
    return [];
  }
}

export function saveRememberedAccount(user) {
  if (typeof window === "undefined") return;

  try {
    const account = toRememberedAccount({ ...user, lastLogin: Date.now() });
    if (!account) return;

    const updated = [
      account,
      ...getRememberedAccounts().filter(({ id }) => id !== account.id),
    ].slice(0, MAX_ACCOUNTS);

    writeAccounts(updated);
  } catch (error) {
    console.warn("Failed to save remembered account:", error);
  }
}

export function removeRememberedAccount(id) {
  if (typeof window === "undefined" || !id) return [];

  try {
    const updated = getRememberedAccounts().filter((account) => account.id !== Number(id));
    writeAccounts(updated);
    return updated;
  } catch (error) {
    console.warn("Failed to remove remembered account:", error);
    return [];
  }
}
