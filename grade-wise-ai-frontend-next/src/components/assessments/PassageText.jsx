import { cn } from "@/lib/cn.js";
import { examText } from "@/lib/ui.js";
import { detectLanguage } from "@/utils/translations.js";

/**
 * A passage exactly as it was given, line by line. Each line has its own direction and font, because a pasted
 * text can have another language than the exam (`lang`), and a passage can hold several.
 */
export default function PassageText({ text, lang, className }) {
  return (
    <div lang={lang} className={cn("max-w-prose space-y-2 break-words text-base leading-relaxed text-foreground", className)}>
      {String(text ?? "")
        .split("\n")
        .map((line, index) => {
          const own = detectLanguage(line);
          return (
            <p key={index} dir="auto" lang={own} className={cn("min-h-[1em] whitespace-pre-wrap", examText, own === "ar" && "font-quran")}>
              {line}
            </p>
          );
        })}
    </div>
  );
}
