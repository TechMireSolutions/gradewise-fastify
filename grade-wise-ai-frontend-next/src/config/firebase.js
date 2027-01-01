import { getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { loadPublicSettings } from "@/lib/publicSettings.js";

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

/** The sign-in of one Firebase project. Each project gets its own app, because the settings can change while the page is open. */
export function getFirebaseAuth(config) {
  const name = `${config.projectId}:${config.apiKey}`;
  return getAuth(getApps().find((app) => app.name === name) ?? initializeApp(config, name));
}

/**
 * The sign-in of the project in use, or null when there is none. Call it when a page with a Google
 * button opens: browsers block the Google window if it opens long after the click.
 */
export async function loadFirebaseAuth() {
  const { google } = await loadPublicSettings();
  return google.apiKey ? getFirebaseAuth(google) : null;
}
