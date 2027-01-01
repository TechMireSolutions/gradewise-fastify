import { signInWithPopup, getRedirectResult } from "firebase/auth";
import { getFirebaseAuth, googleProvider, loadFirebaseAuth } from "@/config/firebase.js";
import { meApi, logoutApi, googleAuthApi } from "./api.js";
import useAuthStore from "./store.js";
import useStudentAnalyticsStore from "@/features/student-analytics/store.js";
import useAssessmentStore from "@/features/assessments/store.js";
import useInstructorAnalyticsStore from "@/features/instructor-analytics/store.js";
import { getActiveDashboardRole, getPostLoginRoute } from "@/utils/redirectByRole.js";
import { saveRememberedAccount } from "./rememberedAccounts.js";

/** Refreshes the signed-in user and pre-fetches the data of the dashboard they are opening. */
async function bootstrapAppData(user, destination) {
  const dashboard = getActiveDashboardRole(user.role, destination);
  const requests = [
    // Verifies the session cookie. The user from sign-in stands if this fails.
    useAuthStore.getState().fetchMe().catch(() => {}),
  ];

  if (dashboard === "student") {
    requests.push(useStudentAnalyticsStore.getState().fetchAssessments());
  } else if (dashboard === "instructor") {
    requests.push(
      useAssessmentStore.getState().getInstructorAssessments(false),
      useInstructorAnalyticsStore.getState().getInstructorOverview(false)
    );
  }

  await Promise.all(requests);
}

/** Stores the user, opens their page and pre-fetches its data without blocking the UI. */
function enterApp(user, router, shouldNavigate) {
  useAuthStore.setState({ user });

  const destination = getPostLoginRoute(user.role);
  router.prefetch(destination);
  if (shouldNavigate()) router.replace(destination);

  bootstrapAppData(user, destination).catch((err) => {
    console.warn("Background data prefetch warning:", err);
  });
}

/** Clears any partial session after a failed or aborted sign-in. */
export async function clearPartialSession() {
  try {
    await logoutApi();
  } catch {
    // Ignore network failure when clearing session
  }
  useAuthStore.setState({ user: null });
}

/** Opens the app for a browser that already holds a valid session cookie. */
export async function resumeSession({ router, shouldNavigate = () => true }) {
  const user = (await meApi()).data?.user;
  if (!user?.role) return null;
  enterApp(user, router, shouldNavigate);
  return user;
}

/**
 * Asks for the Google account once more, and returns the token that proves it. Opens no new session.
 * `config` is a Firebase project to try out in place of the one in use.
 */
export async function confirmWithGoogle(config) {
  const auth = config ? getFirebaseAuth(config) : await loadFirebaseAuth();
  if (!auth) throw new Error("Google sign-in is not configured.");
  const { user } = await signInWithPopup(auth, googleProvider);
  return user.getIdToken(true);
}

/**
 * Google sign-in for every page: gets the Google token, exchanges it for a
 * session, then opens the user's page. Resolves to null when `mode` is
 * "redirect" and the browser is not returning from Google.
 */
export async function signInWithGoogle({
  mode = "popup",
  router,
  onAccountReceived,
  shouldNavigate = () => true,
}) {
  const auth = await loadFirebaseAuth();
  if (!auth) {
    if (mode === "redirect") return null;
    throw new Error("Google sign-in is not configured.");
  }

  const result =
    mode === "redirect"
      ? await getRedirectResult(auth)
      : await signInWithPopup(auth, googleProvider);
  if (!result?.user) {
    if (mode === "redirect") return null;
    throw new Error("No user returned from Google sign-in.");
  }
  onAccountReceived?.();

  const idToken = await result.user.getIdToken();
  const response = await googleAuthApi({ idToken });
  const user = response.data?.user;
  if (!user) {
    throw new Error(response.data?.message || "Failed to authenticate session with server.");
  }

  if (result.user.photoURL && !user.avatar) {
    user.avatar = result.user.photoURL;
  }

  saveRememberedAccount(user);
  enterApp(user, router, shouldNavigate);
  return user;
}
