"use client";

import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { btn, eyebrow, pageTitle } from "@/lib/ui.js";
import StatusPage from "@/components/layout/StatusPage.jsx";

export default function Error({ error, reset }) {
  return (
    <StatusPage
      label={<p className={cn(eyebrow, "mb-2")}>Something went wrong</p>}
      heading={<h1 className={cn(pageTitle, "mb-3")}>We hit a snag</h1>}
      description={error?.message ?? "An unexpected error occurred."}
    >
      <button type="button" onClick={() => reset()} className={btn.primary}>
        Try again
      </button>
      <Link href="/" className={btn.secondary}>
        Go home
      </Link>
    </StatusPage>
  );
}
