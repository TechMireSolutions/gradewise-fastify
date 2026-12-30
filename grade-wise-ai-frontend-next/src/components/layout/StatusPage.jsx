import { cn } from "@/lib/cn.js";
import { card, page, pageDesc } from "@/lib/ui.js";
import AmbientBackground from "./AmbientBackground.jsx";
import MainLandmark from "./MainLandmark.jsx";

/** Full-screen centered message, such as "not found" or a crash. Children are the actions. */
export default function StatusPage({ label, heading, description, children }) {
  return (
    <div className={cn(page, "relative flex min-h-dvh flex-col items-center justify-center px-4 text-center")}>
      <AmbientBackground />
      <MainLandmark className={cn("relative z-10", card, "max-w-md p-6 sm:p-10 shadow-2xl")}>
        {label}
        {heading}
        <p className={cn(pageDesc, "mx-auto mb-8")}>{description}</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">{children}</div>
      </MainLandmark>
    </div>
  );
}
