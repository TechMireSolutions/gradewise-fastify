import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { card, focusRing, page, pageInnerNarrow } from "@/lib/ui.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";

/** Change this whenever the wording of either page changes. */
const EFFECTIVE_DATE = "31 December 2026";

const proseStyles =
  "space-y-3 text-[0.9375rem] leading-relaxed text-muted-foreground [&_li]:ms-5 [&_li]:list-disc [&_strong]:text-foreground [&_ul]:space-y-2";

/** Shared layout of the Terms and the Privacy Policy. `sections` are `{ id, title, content }`. */
export default function LegalPage({ title, summary, sections, other }) {
  return (
    <div className={page}>
      <AmbientBackground />
      <MainLandmark className={pageInnerNarrow}>
        <PageHeader title={title} description={`Effective ${EFFECTIVE_DATE}`} />

        <div className={cn(card, "p-5 sm:p-8")}>
          <div className={proseStyles}>{summary}</div>

          <nav aria-label="On this page" className="my-8 rounded-xl border border-border bg-input p-4">
            <ol className="grid gap-x-6 sm:grid-cols-2">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className={cn("inline-flex min-h-11 items-center rounded-lg text-sm font-medium text-indigo-700 underline dark:text-indigo-400", focusRing)}
                  >
                    {index + 1}. {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {sections.map((section, index) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="mb-8 scroll-mt-20">
              <h2 id={`${section.id}-title`} className="mb-3 text-xl font-bold text-foreground text-balance">
                {index + 1}. {section.title}
              </h2>
              <div className={proseStyles}>{section.content}</div>
            </section>
          ))}

          <p className="border-t border-border pt-4 text-sm text-muted-foreground">
            See also our{" "}
            <Link href={other.href} className={cn("rounded font-medium text-indigo-700 underline dark:text-indigo-400", focusRing)}>
              {other.label}
            </Link>
            .
          </p>
        </div>
      </MainLandmark>
    </div>
  );
}
