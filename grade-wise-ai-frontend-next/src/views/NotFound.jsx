import { cn } from "@/lib/cn.js";
import { accentPanel, btn, card, focusRing, headingGradient, iconBadge, page, shape, statusTone } from "@/lib/ui.js";
import Link from "next/link";
import { FaHome, FaArrowLeft, FaQuestionCircle, FaBookOpen } from "react-icons/fa"
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";

function NotFound() {
  return (
    <div className={cn(page, "flex", "flex-col")}>

      {/* Ambient blobs */}
      <AmbientBackground />

      {/* Centered Content */}
      <div className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16 relative">
        <div className={cn("max-w-lg", "w-full", card, "shadow-2xl", "overflow-hidden")}>
          <div className="pt-10 sm:pt-12 pb-12 sm:pb-16 px-6 sm:px-8 text-center">

            {/* Icon with gradient background */}
            <div className="relative mb-8">
              <div className={cn(accentPanel, "w-28 h-28 sm:w-32 sm:h-32 rounded-2xl", "flex items-center justify-center mx-auto shadow-lg shadow-indigo-500/10")}>
                <div className={cn("p-2.5", "rounded-xl", iconBadge)}>
                  <FaBookOpen className="text-white text-4xl sm:text-5xl" />
                </div>
              </div>
            </div>

            {/* 404 + Title */}
            <div className="mb-8">
              <h1 className={cn("text-7xl sm:text-8xl font-extrabold mb-4", headingGradient)}>
                404
              </h1>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">Page Not Found</h2>
              <div className="w-20 h-0.5 bg-gradient-to-r from-indigo-500 to-violet-600 mx-auto rounded-full"></div>
            </div>

            {/* Description */}
            <p className={cn("text-secondary-foreground", "text-base", "sm:text-lg", "leading-relaxed", "max-w-md", "mx-auto", "mb-10")}>
              Oops! The page you're looking for doesn't exist or has been moved to a different location.
            </p>

            {/* Action Buttons */}
            <div className="space-y-3 sm:space-y-4 max-w-xs mx-auto">
              <Link
                href="/"
                className={cn(btn.primary, "group flex items-center justify-center gap-3 w-full px-5 py-3", "cursor-pointer")}
              >
                <FaHome className="group-hover:scale-110 transition-transform" />
                <span>Return to Dashboard</span>
              </Link>

              <button
                type="button"
                onClick={() => window.history.back()}
                className={cn(btn.secondary, "group flex items-center justify-center gap-3 w-full", focusRing)}
              >
                <FaArrowLeft className="group-hover:-translate-x-1 transition-transform" />
                <span>Go Back</span>
              </button>
            </div>

            {/* Help Section */}
            <div className="mt-10 pt-6 border-t border-border">
              <div className={cn("inline-flex items-center gap-2 px-4 py-2", statusTone.info, shape.panel)}>
                <FaQuestionCircle />
                <p className="text-sm font-semibold">
                  Need help? Contact your instructor or admin.
                </p>
              </div>
            </div>

            {/* Additional Info */}
            <div className="mt-6">
              <p className={cn("text-xs", "text-muted-foreground")}>
                Error Code: 404 | Page Not Found
              </p>
            </div>

          </div>
        </div>
      </div>

    </div>
  )
}

export default NotFound
