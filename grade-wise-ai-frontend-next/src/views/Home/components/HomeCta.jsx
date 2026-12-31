import { cn } from "@/lib/cn.js";
import { btnLg, pageTitle } from "@/lib/ui.js";
import Link from "next/link";

export default function HomeCta({ user }) {
  return (
    <section className="border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div>
          <h2 className={cn(pageTitle, "mb-2")}>Sit your next exam here</h2>
          <p className="max-w-2xl text-muted-foreground text-pretty">
            Students can create an account here. Instructor accounts are created by an administrator.
          </p>
        </div>
        {!user && (
          <Link href="/signup" className={cn(btnLg.primary, "shrink-0")}>
            Create student account
          </Link>
        )}
      </div>
    </section>
  );
}
