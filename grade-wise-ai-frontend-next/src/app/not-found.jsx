import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { btn, eyebrow, heroTitle } from "@/lib/ui.js";
import StatusPage from "@/components/layout/StatusPage.jsx";

export default function NotFound() {
  return (
    <StatusPage
      label={<p className={cn(eyebrow, "mb-2")}>Page not found</p>}
      heading={<h1 className={cn(heroTitle, "mb-2")}>404</h1>}
      description="This page could not be found. It may have moved or no longer exists."
    >
      <Link href="/" className={btn.primary}>
        Back to home
      </Link>
    </StatusPage>
  );
}
