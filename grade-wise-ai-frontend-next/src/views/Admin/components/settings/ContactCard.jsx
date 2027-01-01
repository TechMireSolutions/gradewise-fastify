import { useState } from "react";
import { FaAddressCard } from "react-icons/fa";
import { FormDialog } from "@/components/ui/index.js";
import { saveSiteSettingsAPI } from "@/features/admin/api.js";
import { DEFAULT_PUBLIC_SETTINGS, withDefaults } from "@/lib/publicSettings.js";
import { contactSchema } from "@/schemas/siteSettingsSchemas.js";
import SettingsCard from "./SettingsCard.jsx";

export default function ContactCard({ contact: { values, isSaved }, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const { siteName, supportEmail, companyName } = withDefaults({ contact: values }).contact;
  const usual = DEFAULT_PUBLIC_SETTINGS.contact;
  const save = async (entered) => {
    await saveSiteSettingsAPI("contact", entered);
    setIsOpen(false);
    await onChange("Name and contact saved.");
  };

  return (
    <SettingsCard
      group="contact"
      title="Name and contact"
      icon={FaAddressCard}
      description="Everyone sees these on the pages, in emails and reports, and in the terms and the privacy policy."
      rows={[["Site name", siteName], ["Support email", supportEmail], ["Company name", companyName]]}
      isSaved={isSaved}
      resetWarning={`The site shows ${usual.siteName}, ${usual.supportEmail} and ${usual.companyName} again.`}
      onEdit={() => setIsOpen(true)}
      onChange={onChange}
    >
      {isOpen && (
        <FormDialog
          title="Name and contact"
          subtitle="Shown to everyone who visits the site."
          icon={<FaAddressCard aria-hidden="true" />}
          fields={[
            { name: "siteName", label: "Site name" },
            { name: "supportEmail", label: "Support email", type: "email" },
            { name: "companyName", label: "Company name", hint: "The company that runs the site, as named in the terms and the privacy policy." },
          ]}
          schema={contactSchema}
          initialValues={{ siteName, supportEmail, companyName }}
          submitLabel="Save"
          onSubmit={save}
          onClose={() => setIsOpen(false)}
        />
      )}
    </SettingsCard>
  );
}
