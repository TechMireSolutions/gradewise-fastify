import { useState } from "react";
import { FaAddressCard } from "react-icons/fa";
import { FormDialog } from "@/components/ui/index.js";
import { saveSiteSettingsAPI } from "@/features/admin/api.js";
import { DEFAULT_PUBLIC_SETTINGS } from "@/lib/publicSettings.js";
import { contactSchema } from "@/schemas/siteSettingsSchemas.js";
import SettingsCard from "./SettingsCard.jsx";

export default function ContactCard({ contact: { values, isSaved }, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const { supportEmail, companyName } = values ?? DEFAULT_PUBLIC_SETTINGS.contact;
  const save = async (entered) => {
    await saveSiteSettingsAPI("contact", entered);
    setIsOpen(false);
    await onChange("Contact details saved.");
  };

  return (
    <SettingsCard
      group="contact"
      title="Contact details"
      icon={FaAddressCard}
      description="Everyone sees these in the footer, the terms and the privacy policy."
      rows={[["Support email", supportEmail], ["Company name", companyName]]}
      isSaved={isSaved}
      resetWarning={`The site shows ${DEFAULT_PUBLIC_SETTINGS.contact.supportEmail} and ${DEFAULT_PUBLIC_SETTINGS.contact.companyName} again.`}
      onEdit={() => setIsOpen(true)}
      onChange={onChange}
    >
      {isOpen && (
        <FormDialog
          title="Contact details"
          subtitle="Shown to everyone who visits the site."
          icon={<FaAddressCard aria-hidden="true" />}
          fields={[
            { name: "supportEmail", label: "Support email", type: "email" },
            { name: "companyName", label: "Company name", hint: "The company that runs the site, as named in the terms and the privacy policy." },
          ]}
          schema={contactSchema}
          initialValues={{ supportEmail, companyName }}
          submitLabel="Save"
          onSubmit={save}
          onClose={() => setIsOpen(false)}
        />
      )}
    </SettingsCard>
  );
}
