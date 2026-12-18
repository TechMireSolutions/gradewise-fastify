import { cn } from "@/lib/cn.js";
import { card, cardInteractive, eyebrowPill, headingGradient } from "@/lib/ui.js";
import { FaStar } from "react-icons/fa";
import { FEATURES } from "../constants/homeContent.js";

export default function HomeFeatures() {
  return (
    <section className="relative py-16 sm:py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12 sm:mb-16">
          <div className={cn(eyebrowPill, "mb-6")}>
            <FaStar className="text-amber-500 dark:text-amber-400 text-xs" />
            <span>Built for educators</span>
          </div>
          <h2 className={cn("text-2xl", "sm:text-3xl", "md:text-4xl", "font-bold", "text-foreground", "mb-4", "tracking-tight", "px-4")}>
            Everything you need to{" "}
            <span className={headingGradient}>run smarter assessments</span>
          </h2>
          <p className={cn("text-base", "sm:text-lg", "text-muted-foreground", "max-w-2xl", "mx-auto", "px-4", "leading-relaxed")}>
            Discover the features that make Gradewise AI the perfect solution for modern education.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {FEATURES.map((feature) => {
            const Icon = feature.Icon
            return (
              <article
                key={feature.title}
                className={cn("group", card, cardInteractive, "shadow-xl", "p-6", "sm:p-8", "text-center", "hover:-translate-y-1")}
              >
                <div className={`bg-gradient-to-br ${feature.iconBg} w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg ${feature.shadowColor} group-hover:scale-110 transition-transform duration-200`}>
                  <Icon className="text-2xl sm:text-3xl text-white" />
                </div>
                <h3 className={cn("text-lg", "font-semibold", "text-foreground", "mb-3")}>
                  {feature.title}
                </h3>
                <p className={cn("text-sm", "text-muted-foreground", "leading-relaxed")}>
                  {feature.description}
                </p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  );
}
