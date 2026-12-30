import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { btn, eyebrowPill, headingGradient } from "@/lib/ui.js";
import StatusPage from "@/components/layout/StatusPage.jsx";

export default function NotFound() {
  return (
    <StatusPage
      label={<p className={cn(eyebrowPill, "mb-6")}>Page not found</p>}
      heading={<h1 className={cn("text-6xl font-bold mb-2", headingGradient)}>404</h1>}
      description="This page could not be found. It may have moved or no longer exists."
    >
      <Link href="/" className={btn.primary}>
        Back to home
      </Link>
    </StatusPage>
  );
}
