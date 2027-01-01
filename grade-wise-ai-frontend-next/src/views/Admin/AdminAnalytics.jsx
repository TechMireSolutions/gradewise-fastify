"use client";

import { page, pageInner } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import SiteAnalytics from "@/components/analytics/SiteAnalytics.jsx";

export default function AdminAnalytics() {
  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Administration"
          title="Analytics"
          description="Results of every institute and teacher. The latest attempt of each student counts."
        />
        <SiteAnalytics />
      </MainLandmark>
    </div>
  );
}
