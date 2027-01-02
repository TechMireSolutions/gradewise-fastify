import Link from "next/link";
import { FaArrowRight } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, sectionLink } from "@/lib/ui.js";

/** A list on the dashboard with a link to the page that has all of it. */
export default function DashboardPanel({ title, icon: Icon, href, linkText, children }) {
  return (
    <section aria-label={title} className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
          {title}
        </h2>
        <Link
          href={href}
          className={sectionLink}
        >
          {linkText}
          <FaArrowRight className="size-3 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
      <div className={cn(card, "@container overflow-hidden")}>{children}</div>
    </section>
  );
}
