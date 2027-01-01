import { getServerSettings } from "@/lib/serverSettings.js";
import TermsOfService from "@/views/Legal/TermsOfService.jsx";

export async function generateMetadata() {
  const { siteName } = (await getServerSettings()).contact;
  return { title: "Terms of Service", description: `The rules for using ${siteName}.` };
}

export default function Page() {
  return <TermsOfService />;
}
