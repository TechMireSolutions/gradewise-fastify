import Link from "next/link";
import { FaArrowRight } from "react-icons/fa";
import { sectionLink } from "@/lib/ui.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";

/** A list on the dashboard with a link to the page that has all of it. */
export default function DashboardPanel({ title, href, linkText, children }) {
  return (
    <section aria-label={title}>
      <DashboardSectionCard
        title={title}
        bodyClassName="@container"
        actions={
          <Link href={href} className={sectionLink}>
            {linkText}
            <FaArrowRight className="size-3 rtl:rotate-180" aria-hidden="true" />
          </Link>
        }
      >
        {children}
      </DashboardSectionCard>
    </section>
  );
}
