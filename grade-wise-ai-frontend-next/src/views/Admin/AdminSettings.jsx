"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button, ErrorState, PageLoader } from "@/components/ui/index.js";
import { fetchSiteSettingsAPI } from "@/features/admin/api.js";
import useAuthStore from "@/features/auth/store.js";
import { forgetPublicSettings } from "@/lib/publicSettings.js";
import { page, pageInner } from "@/lib/ui.js";
import ContactCard from "./components/settings/ContactCard.jsx";
import EmailAccountCard from "./components/settings/EmailAccountCard.jsx";
import GoogleCard from "./components/settings/GoogleCard.jsx";
import NumbersCard from "./components/settings/NumbersCard.jsx";
import RecaptchaCard from "./components/settings/RecaptchaCard.jsx";

/** Only for the super admin: what used to need a change on the server. */
export default function AdminSettings() {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const { data: settings, isPending, isFetching, refetch } = useQuery({
    queryKey: ["site-settings", user?.id],
    queryFn: async () => (await fetchSiteSettingsAPI()).data.data,
    staleTime: 0,
  });

  const handleChange = async (message) => {
    toast.success(message);
    forgetPublicSettings();
    await Promise.all([refetch(), queryClient.invalidateQueries({ queryKey: ["public-settings"] })]);
  };

  if (isPending) return <PageLoader message="Loading settings..." />;

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Administration"
          title="Settings"
          description="Only you see and change these. A change counts for the whole site within a minute."
        >
          <Button asChild variant="secondary" size="sm">
            <Link href="/admin/system">System health</Link>
          </Button>
        </PageHeader>
        {settings ? (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <div className="grid gap-6">
              <NumbersCard group="limits" settings={settings.limits} onChange={handleChange} />
              <EmailAccountCard userId={user.id} />
              <NumbersCard group="protection" settings={settings.protection} onChange={handleChange} />
            </div>
            <div className="grid gap-6">
              <ContactCard contact={settings.contact} onChange={handleChange} />
              <NumbersCard group="exams" settings={settings.exams} onChange={handleChange} />
            </div>
            <RecaptchaCard recaptcha={settings.recaptcha} onChange={handleChange} />
            <GoogleCard google={settings.google} user={user} onChange={handleChange} />
          </div>
        ) : (
          <ErrorState title="Could not load the settings" onRetry={refetch} retrying={isFetching} />
        )}
      </MainLandmark>
    </div>
  );
}
