import { useState } from "react";
import { FaGoogle } from "react-icons/fa";
import { FormDialog } from "@/components/ui/index.js";
import { saveSiteSettingsAPI } from "@/features/admin/api.js";
import { confirmWithGoogle } from "@/features/auth/bootstrap.js";
import usePublicSettings from "@/hooks/usePublicSettings.js";
import { link } from "@/lib/ui.js";
import { googleSchema } from "@/schemas/siteSettingsSchemas.js";
import SettingsCard from "./SettingsCard.jsx";

/** What Firebase answers with when something in the new project is not ready. */
const PROBLEMS = {
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/popup-closed-by-user": "The Google window was closed, so nothing was saved.",
  "auth/cancelled-popup-request": "The Google window was closed, so nothing was saved.",
  "auth/unauthorized-domain": "Add this website to the authorized domains of the Firebase project, then try again.",
  "auth/operation-not-allowed": "Turn on Google as a sign-in provider in the Firebase project, then try again.",
  "auth/configuration-not-found": "Turn on Authentication with Google in the Firebase project, then try again.",
};

async function signInThrough(project) {
  try {
    return await confirmWithGoogle({ ...project, authDomain: `${project.projectId}.firebaseapp.com` });
  } catch (error) {
    if (!error.code?.startsWith("auth/")) throw error;
    const isWrongKey = error.code.includes("api-key");
    throw new Error(PROBLEMS[error.code] ?? (isWrongKey ? "Google does not know this API key." : `The sign-in through this project failed (${error.code}). Nothing was saved.`), { cause: error });
  }
}

export default function GoogleCard({ google, user, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const { google: current } = usePublicSettings();
  const save = async (entered) => {
    const project = Object.fromEntries(Object.entries(entered).map(([name, value]) => [name, value.trim()]));
    await saveSiteSettingsAPI("google", { ...project, idToken: await signInThrough(project) });
    setIsOpen(false);
    await onChange("Google sign-in saved.");
  };

  return (
    <SettingsCard
      group="google"
      title="Google sign-in"
      icon={FaGoogle}
      description="The Firebase project behind the “Continue with Google” button. A new one is saved only after you have signed in through it."
      rows={[
        ["Firebase project", google.projectId ?? "Not set up"],
        ["Comes from", google.isSaved ? "Saved here" : "The server's settings file"],
      ]}
      isSaved={google.isSaved}
      resetWarning={
        google.isOnServer
          ? "The site uses the project in the server's settings file again. If that is another project, everyone who signs in with Google is signed out once. They keep their account and sign in with the same Google address."
          : "The server has no project of its own, so nobody could sign in with Google any more."
      }
      onEdit={() => setIsOpen(true)}
      onChange={onChange}
    >
      {isOpen && (
        <FormDialog
          title="Google sign-in"
          subtitle="Google asks you to sign in, to make sure that the new project works."
          icon={<FaGoogle aria-hidden="true" />}
          fields={[
            { name: "projectId", label: "Project ID" },
            { name: "apiKey", label: "API key" },
            { name: "appId", label: "App ID" },
          ]}
          schema={googleSchema}
          initialValues={{ projectId: current.projectId ?? "", apiKey: current.apiKey ?? "", appId: current.appId ?? "" }}
          submitLabel="Check with Google and save"
          onSubmit={save}
          onClose={() => setIsOpen(false)}
        >
          <ol className="list-decimal space-y-1 ps-5 text-sm text-muted-foreground">
            <li>
              In the{" "}
              <a href="https://console.firebase.google.com" target="_blank" rel="noopener noreferrer" className={link}>
                Firebase console
              </a>
              , turn on Google under Authentication, Sign-in method.
            </li>
            <li>
              Under Settings, Authorized domains, add <strong className="break-words text-foreground">{window.location.hostname}</strong>.
            </li>
            <li>Copy the three values from Project settings, Your apps, Web app.</li>
          </ol>
          <p className="text-sm text-secondary-foreground text-pretty">
            With another project, everyone who signs in with Google is signed out once. They keep their account and sign in
            with the same Google address.
            {user.provider === "google" && " You use Google yourself, so choose your own account now."}
          </p>
        </FormDialog>
      )}
    </SettingsCard>
  );
}
