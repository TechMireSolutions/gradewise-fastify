import { getServerSettings } from "@/lib/serverSettings.js";
import PrivacyPolicy from "@/views/Legal/PrivacyPolicy.jsx";

export async function generateMetadata() {
  const { siteName } = (await getServerSettings()).contact;
  return { title: "Privacy Policy", description: `What ${siteName} collects, why, who receives it and the choices you have.` };
}

export default function Page() {
  return <PrivacyPolicy />;
}
