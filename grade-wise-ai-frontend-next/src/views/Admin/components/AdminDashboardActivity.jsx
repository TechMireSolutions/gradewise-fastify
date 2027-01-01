import { FaHistory } from "react-icons/fa";
import ActivityList from "@/components/admin/ActivityList.jsx";
import useActivity from "@/hooks/useActivity.js";
import DashboardPanel from "./DashboardPanel.jsx";

/** The latest entries of the activity log. Nothing while there are none: the log has its own page. */
export default function AdminDashboardActivity() {
  const { data } = useActivity({ limit: 5 });
  if (!data?.total) return null;
  return (
    <DashboardPanel title="Latest activity" icon={FaHistory} href="/admin/activity" linkText="Activity log">
      <ActivityList entries={data.entries} />
    </DashboardPanel>
  );
}
