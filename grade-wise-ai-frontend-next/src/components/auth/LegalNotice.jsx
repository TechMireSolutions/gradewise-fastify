import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";

const linkStyles = cn("rounded font-medium text-indigo-700 underline dark:text-indigo-400", focusRing);

/** Shown where an account can be created. The reCAPTCHA line replaces its badge, which `config/captcha.js` hides. */
export default function LegalNotice({ action }) {
  return (
    <div className="space-y-2 text-center text-xs leading-relaxed text-muted-foreground text-pretty">
      <p>
        By {action}, you agree to the <Link href="/terms" className={linkStyles}>Terms of Service</Link> and confirm that
        you are at least 13 and, if you are under 18, that a parent, guardian or your school agrees. The{" "}
        <Link href="/privacy" className={linkStyles}>Privacy Policy</Link> explains how we use your data.
      </p>
      <p>
        This site is protected by reCAPTCHA and the Google{" "}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={linkStyles}>Privacy Policy</a>{" "}
        and{" "}
        <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className={linkStyles}>Terms of Service</a>{" "}
        apply.
      </p>
    </div>
  );
}
