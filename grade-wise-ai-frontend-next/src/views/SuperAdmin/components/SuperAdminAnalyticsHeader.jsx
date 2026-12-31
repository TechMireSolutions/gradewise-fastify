import { FaChartBar, FaSync } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button } from "@/components/ui/index.js";

export default function SuperAdminAnalyticsHeader({ refreshing, onRefresh }) {
  return (
    <PageHeader
      eyebrow="Super Admin"
      title="Platform Analytics"
      description="Users, assessments, exam attempts and scores across the platform."
      icon={FaChartBar}
    >
      <Button type="button" variant="secondary" onClick={onRefresh} disabled={refreshing}>
        <FaSync className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
        {refreshing ? "Refreshing..." : "Refresh"}
      </Button>
    </PageHeader>
  );
}
