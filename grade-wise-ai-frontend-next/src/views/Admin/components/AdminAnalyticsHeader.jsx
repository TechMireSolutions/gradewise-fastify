import { FaSync } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button } from "@/components/ui/index.js";

export default function AdminAnalyticsHeader({ refreshing, onRefresh }) {
  return (
    <PageHeader
      eyebrow="Administration"
      title="Platform Analytics"
      description="Users, assessments, exam attempts and scores across the platform."
    >
      <Button type="button" variant="secondary" onClick={onRefresh} disabled={refreshing}>
        <FaSync className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
        {refreshing ? "Refreshing..." : "Refresh"}
      </Button>
    </PageHeader>
  );
}
