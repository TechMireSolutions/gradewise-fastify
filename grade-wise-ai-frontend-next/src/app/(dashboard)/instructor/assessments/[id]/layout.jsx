import { getTitles } from "@/lib/serverSettings.js";

// The template repeats the root one: a title set here would otherwise drop it for the pages below.
export const generateMetadata = async () => ({ title: await getTitles("Assessment Details") });

export default function Layout({ children }) {
  return children;
}
