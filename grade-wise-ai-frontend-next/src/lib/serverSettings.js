import { DEFAULT_PUBLIC_SETTINGS, withDefaults } from "./publicSettings.js";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5005";

/** The public settings for what the server draws, at most a minute old. The defaults while the API does not answer. */
export async function getServerSettings() {
  try {
    const response = await fetch(`${API_URL}/api/public-settings`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(3000) });
    return response.ok ? withDefaults((await response.json()).data) : DEFAULT_PUBLIC_SETTINGS;
  } catch {
    return DEFAULT_PUBLIC_SETTINGS;
  }
}

/** `getTitles("Assessments")` names a part of the site and repeats the site name for the pages below it. */
export async function getTitles(title) {
  const { siteName } = (await getServerSettings()).contact;
  return { default: title ?? `${siteName} - Assessment Platform`, template: `%s | ${siteName}` };
}
