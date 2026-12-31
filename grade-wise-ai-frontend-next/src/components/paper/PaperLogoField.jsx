import { useRef, useState } from "react";
import { FaImage, FaTrash } from "react-icons/fa";
import { Button, FormFieldError, Label } from "@/components/ui";
import { resizeLogo } from "@/utils/resizeLogo.js";

/** Chooses the picture printed beside the school's name. `value` is a data URL. */
export default function PaperLogoField({ value, onChange, t }) {
  const inputRef = useRef(null);
  const [isInvalid, setIsInvalid] = useState(false);

  const handleFile = async (event) => {
    const [file] = event.target.files;
    // Cleared so that choosing the same file again counts as a change.
    event.target.value = "";
    if (!file) return;
    try {
      onChange(await resizeLogo(file));
      setIsInvalid(false);
    } catch {
      setIsInvalid(true);
    }
  };

  return (
    <div>
      <Label htmlFor="logo">{t("logo")}</Label>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-input p-3">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- a data URL, which next/image cannot optimize
            <img src={value} alt={t("logo")} className="max-h-full max-w-full" />
          ) : (
            <FaImage className="text-xl text-slate-400" aria-hidden="true" />
          )}
        </div>
        <input
          ref={inputRef}
          id="logo"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFile}
          className="sr-only"
          tabIndex={-1}
        />
        <Button type="button" variant="secondary" size="sm" onClick={() => inputRef.current.click()} className="min-h-11">
          {t(value ? "logoChange" : "logoChoose")}
        </Button>
        {value && (
          <Button type="button" variant="secondary" size="sm" onClick={() => onChange("")} className="min-h-11">
            <FaTrash aria-hidden="true" />
            {t("logoRemove")}
          </Button>
        )}
        <p className="text-xs text-muted-foreground">{t("logoHint")}</p>
      </div>
      <FormFieldError message={isInvalid ? t("logoInvalid") : ""} />
    </div>
  );
}
