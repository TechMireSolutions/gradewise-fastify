import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import LanguageFlag from "@/components/ui/LanguageFlag.jsx";
import { LANGUAGE_OPTIONS } from "@/utils/translations.js";

export default function LanguagePicker({ label, value, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      {LANGUAGE_OPTIONS.map((lang) => (
        <button
          key={lang.value}
          type="button"
          aria-pressed={value === lang.value}
          onClick={() => onChange?.(lang.value)}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 px-3 py-1.5 rounded-xl font-medium text-xs transition duration-200 active:scale-95 cursor-pointer",
            focusRing,
            value === lang.value
              ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-btn-secondary border border-border text-secondary-foreground hover:text-foreground hover:bg-surface-elevated"
          )}
        >
          <LanguageFlag language={lang.value} size="sm" />
          <span>{lang.name}</span>
        </button>
      ))}
    </div>
  );
}
