import { useState } from "react";
import { FaRobot } from "react-icons/fa";
import { FormDialog } from "@/components/ui/index.js";
import { getTokenForNewKey } from "@/config/captcha.js";
import { saveSiteSettingsAPI } from "@/features/admin/api.js";
import { link } from "@/lib/ui.js";
import { recaptchaSchema } from "@/schemas/siteSettingsSchemas.js";
import SettingsCard from "./SettingsCard.jsx";

function describeKeys({ isSaved, isOnServer }) {
  if (isSaved) return "Saved here";
  return isOnServer ? "From the server's settings file" : "Not set up";
}

export default function RecaptchaCard({ recaptcha, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const save = async (entered) => {
    const [siteKey, secretKey] = [entered.siteKey.trim(), entered.secretKey.trim()];
    await saveSiteSettingsAPI("recaptcha", { siteKey, secretKey, token: await getTokenForNewKey(siteKey) });
    setIsOpen(false);
    await onChange("reCAPTCHA keys saved.");
  };

  return (
    <SettingsCard
      group="recaptcha"
      title="reCAPTCHA"
      icon={FaRobot}
      description="Keeps robots away from sign-in and sign-up. New keys are tried out first and saved only when they work."
      rows={[["Keys", describeKeys(recaptcha)], ...(recaptcha.siteKey ? [["Site key", recaptcha.siteKey]] : [])]}
      isSaved={recaptcha.isSaved}
      resetWarning={
        recaptcha.isOnServer
          ? "The site uses the keys in the server's settings file again."
          : "The server has no keys of its own. Nobody could sign in with a password or sign up any more."
      }
      onEdit={() => setIsOpen(true)}
      onChange={onChange}
    >
      {isOpen && (
        <FormDialog
          title="reCAPTCHA keys"
          subtitle="Both keys belong together, so they are always changed together."
          icon={<FaRobot aria-hidden="true" />}
          fields={[
            { name: "siteKey", label: "Site key" },
            {
              name: "secretKey",
              label: "Secret key",
              type: "password",
              autoComplete: "new-password",
              hint: "It is stored encrypted and never shown again.",
            },
          ]}
          schema={recaptchaSchema}
          initialValues={{ siteKey: recaptcha.siteKey ?? "", secretKey: "" }}
          submitLabel="Check and save"
          onSubmit={save}
          onClose={() => setIsOpen(false)}
        >
          <ol className="list-decimal space-y-1 ps-5 text-sm text-muted-foreground">
            <li>
              Open{" "}
              <a href="https://www.google.com/recaptcha/admin/create" target="_blank" rel="noopener noreferrer" className={link}>
                Google reCAPTCHA
              </a>{" "}
              and choose the type “Score based (v3)”.
            </li>
            <li>
              Add the domain <strong className="break-words text-foreground">{window.location.hostname}</strong>.
            </li>
            <li>Copy both keys here.</li>
          </ol>
        </FormDialog>
      )}
    </SettingsCard>
  );
}
