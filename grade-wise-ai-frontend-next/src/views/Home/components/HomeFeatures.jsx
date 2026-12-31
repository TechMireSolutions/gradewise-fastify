import { cn } from "@/lib/cn.js";
import { pageTitle } from "@/lib/ui.js";
import { FEATURES } from "../constants/homeContent.js";

export default function HomeFeatures() {
  return (
    <section className="border-t border-border bg-card">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:px-8 lg:py-24">
        <div>
          <h2 className={cn(pageTitle, "mb-3")}>From question paper to feedback</h2>
          <p className="text-muted-foreground text-pretty">
            What instructors, students and administrators can do.
          </p>
        </div>

        <div className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
          {FEATURES.map(({ Icon, title, description }) => (
            <article key={title}>
              <h3 className="mb-2 flex items-center gap-2.5 text-base font-semibold text-foreground">
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                {title}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
