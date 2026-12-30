import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaUserCircle, FaTimes } from "react-icons/fa";

function GoogleColorIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.24v3.15C3.26 21.36 7.33 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.24C.45 8.16 0 9.97 0 12c0 2.03.45 3.84 1.24 5.42l4.04-3.15Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.24 6.58l4.04 3.15c.95-2.83 3.6-4.98 6.72-4.98Z"
      />
    </svg>
  );
}

export default function RememberedAccountCard({
  account,
  onSelect,
  onRemove,
  disabled = false,
}) {
  const [imgError, setImgError] = useState(false);

  const firstName = account.name
    ? account.name.trim().split(" ")[0]
    : account.email.split("@")[0];

  return (
    <div
      className={cn(
        "group flex w-full items-center rounded-xl border border-border bg-card/90 shadow-md backdrop-blur-sm transition duration-200",
        "hover:border-indigo-500/50 hover:bg-card hover:shadow-lg hover:shadow-indigo-500/10",
        disabled && "opacity-60"
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(account)}
        disabled={disabled}
        className={cn(
          "flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl py-3 ps-3.5 pe-2 text-start cursor-pointer disabled:cursor-not-allowed",
          focusRing
        )}
      >
        {account.avatar && !imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={account.avatar}
            alt=""
            onError={() => setImgError(true)}
            className="w-10 h-10 rounded-full object-cover border border-border/80 shrink-0 shadow-sm"
          />
        ) : (
          <span
            className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-bold flex items-center justify-center shrink-0 text-sm shadow-md"
            aria-hidden="true"
          >
            {account.name ? account.name.charAt(0).toUpperCase() : <FaUserCircle className="w-6 h-6" />}
          </span>
        )}

        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground group-hover:text-indigo-700 dark:group-hover:text-indigo-400 transition-colors truncate">
            Sign in as {firstName}
          </span>
          <span className="block text-xs text-muted-foreground truncate">{account.email}</span>
        </span>

        {account.provider === "google" && <GoogleColorIcon className="w-5 h-5 shrink-0" />}
      </button>

      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(account.email)}
          disabled={disabled}
          aria-label={`Remove ${account.email} from this browser`}
          className={cn(
            "me-1.5 flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/15 transition-colors cursor-pointer disabled:cursor-not-allowed",
            focusRing
          )}
        >
          <FaTimes className="w-3 h-3" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
