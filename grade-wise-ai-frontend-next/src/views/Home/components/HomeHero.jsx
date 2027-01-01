import SiteName from "@/components/SiteName.jsx";
import { btn, btnLg, heroTitle } from "@/lib/ui.js";
import Link from "next/link";
import { FaCheck } from "react-icons/fa";
import { BENEFITS } from "../constants/homeContent.js";
import MarkedAnswerSheet from "./MarkedAnswerSheet.jsx";
import { ROLE_LABELS } from "@/utils/roleDisplay.js";
import { getDestinationRoute } from "@/utils/redirectByRole.js";

function SignedInActions({ user }) {
  return (
    <div className="mt-8">
      <p className="mb-4 text-sm text-muted-foreground">
        Signed in as <span className="font-medium text-foreground">{user.name}</span>,{" "}
        {ROLE_LABELS[user.role] ?? user.role}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href={getDestinationRoute(user.role)} className={btn.primary}>
          Go to Dashboard
        </Link>
        <Link href="/profile" className={btn.secondary}>
          View Profile
        </Link>
      </div>
    </div>
  );
}

function VisitorActions() {
  return (
    <div className="mt-8">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/login" className={btnLg.primary}>
          Sign In
        </Link>
        <Link href="/signup" className={btnLg.secondary}>
          Create student account
        </Link>
      </div>
      <p className="mt-4 text-sm text-muted-foreground text-pretty">
        Are you an instructor? Your administrator creates your account.
      </p>
    </div>
  );
}

export default function HomeHero({ user }) {
  return (
    <section
      aria-labelledby="home-hero-heading"
      className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20"
    >
      <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 id="home-hero-heading" className={heroTitle}>
            Every exam marked, every mark explained
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-secondary-foreground text-pretty">
            Instructors build the exam. Each student sits their own version, and <SiteName /> marks it and
            says why each mark was given.
          </p>
          {user ? <SignedInActions user={user} /> : <VisitorActions />}
        </div>
        <MarkedAnswerSheet />
      </div>

      <ul className="mt-12 grid gap-x-8 gap-y-3 border-t border-border pt-6 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
        {BENEFITS.map((text) => (
          <li key={text} className="flex items-center gap-2.5 text-sm text-secondary-foreground">
            <FaCheck className="size-3 shrink-0 text-margin" aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
