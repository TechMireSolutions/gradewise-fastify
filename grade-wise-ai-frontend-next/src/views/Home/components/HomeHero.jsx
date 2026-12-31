import { cn } from "@/lib/cn.js";
import { btn, btnLg, card, eyebrowPill, headingGradient, heroTitle, iconBadgeTeal } from "@/lib/ui.js";
import Link from "next/link";
import {
  FaRocket,
  FaUsers,
  FaArrowRight,
  FaCheckCircle,
  FaTachometerAlt,
  FaUserCircle,
  FaGraduationCap,
  FaBook,
} from "react-icons/fa";
import { BENEFITS } from "../constants/homeContent.js";
import { ROLE_LABELS } from "@/utils/roleDisplay.js";
import { ROLE_ICON_MAP } from "@/components/ui/roleIcons.js";
import { getDestinationRoute } from "@/utils/redirectByRole.js";

export default function HomeHero({ user }) {
  const UserIcon = ROLE_ICON_MAP[user?.role] ?? FaUserCircle;
  const dashboardLink = user ? getDestinationRoute(user.role) : "/login";

  return (
    <section className="relative" aria-labelledby="home-hero-heading">
      <div className="absolute top-10 sm:top-20 end-4 sm:end-10 opacity-[0.07] dark:opacity-[0.05] animate-float pointer-events-none" aria-hidden="true">
        <FaGraduationCap className="text-6xl sm:text-8xl lg:text-9xl text-violet-500" />
      </div>
      <div className="absolute bottom-10 sm:bottom-20 start-4 sm:start-10 opacity-[0.07] dark:opacity-[0.05] animate-float animation-delay-2000 pointer-events-none" aria-hidden="true">
        <FaBook className="text-6xl sm:text-8xl lg:text-9xl text-indigo-500" />
      </div>

      <div className="relative w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-20 lg:py-28">
        <div className="text-center max-w-5xl mx-auto">
          <div className={cn(eyebrowPill, "mb-6")}>
            <FaGraduationCap className="text-teal-500 dark:text-teal-400 text-xs" />
            <span>Modern Learning Platform</span>
          </div>

          <h1 id="home-hero-heading" className={cn(heroTitle, "mb-4", "sm:mb-6", "px-2")}>
            Teach smarter.{" "}
            <span className={cn(headingGradient, "animate-gradient")}>
              Assess better.
            </span>
          </h1>

          <p className={cn("text-base", "sm:text-lg", "md:text-xl", "text-secondary-foreground", "mb-8", "sm:mb-10", "max-w-3xl", "mx-auto", "leading-relaxed", "px-4")}>
            Gradewise AI helps educators create assessments, grade with confidence, and give students{" "}
            <span className="font-semibold text-teal-700 dark:text-teal-300">clear, explainable feedback</span>
            {" "}in one place.
          </p>

          {user ? (
            <div className="animate-fade-in max-w-md mx-auto mb-10 sm:mb-12">
              <div className={cn(card, "shadow-2xl", "p-8", "sm:p-10")}>
                <div className={cn(iconBadgeTeal, "w-fit", "mx-auto", "mb-6", "p-4")}>
                  <UserIcon className="text-3xl sm:text-4xl" />
                </div>
                <h2 className={cn("text-xl", "sm:text-2xl", "font-bold", "text-foreground", "mb-2")}>
                  Hello, {user.name}!
                </h2>
                <p className={cn("text-sm", "sm:text-base", "text-muted-foreground", "mb-8")}>
                  You are logged in as{" "}
                  <span className={cn("font-bold", headingGradient)}>
                    {ROLE_LABELS[user.role] ?? user.role}
                  </span>
                </p>
                <div className="space-y-3">
                  <Link href={dashboardLink} className={cn(btn.primary, "w-full")}>
                    <FaTachometerAlt />
                    Go to Dashboard
                    <FaArrowRight />
                  </Link>
                  <Link href="/profile" className={cn(btn.secondary, "w-full")}>
                    <FaUserCircle />
                    View Profile
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 justify-center items-stretch sm:items-center px-4 mb-10 sm:mb-12 animate-fade-in max-w-lg mx-auto sm:max-w-none">
              <Link href="/login" className={cn(btnLg.primary, "w-full", "sm:w-auto")}>
                <FaRocket />
                Sign In
                <FaArrowRight />
              </Link>
              <Link href="/signup" className={cn(btnLg.secondary, "w-full", "sm:w-auto")}>
                <FaUsers />
                Create student account
              </Link>
            </div>
          )}

          {!user && (
            <p className="mb-10 px-4 text-sm text-muted-foreground text-pretty">
              Are you an instructor? Your administrator creates your account.
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 max-w-2xl mx-auto px-4">
            {BENEFITS.map((text) => (
              <div
                key={text}
                className={cn("flex", "items-center", "gap-3", card, "px-4", "py-3", "text-start")}
              >
                <FaCheckCircle className="text-emerald-500 dark:text-emerald-400 text-lg shrink-0" />
                <span className={cn("text-sm", "text-secondary-foreground", "font-medium")}>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
