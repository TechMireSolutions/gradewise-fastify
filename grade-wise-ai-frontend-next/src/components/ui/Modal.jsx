"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn.js";
import { focusRing, iconBadge } from "@/lib/ui.js";
import { useEffect, useState, useCallback } from "react";
import { FaCheck, FaTimes, FaExclamationTriangle, FaInfoCircle } from "react-icons/fa";

const DANGER_CONFIRM =
  "bg-gradient-to-r from-red-700 to-rose-700 hover:brightness-110 shadow-lg shadow-red-500/30 hover:shadow-red-500/50 focus-visible:ring-red-400";

const TYPE_STYLES = {
  success: {
    borderAccent: "border-s-emerald-500",
    icon: FaCheck,
    iconBg: "bg-gradient-to-br from-emerald-700 to-teal-700 shadow-lg shadow-emerald-500/25",
    titleText: "text-emerald-700 dark:text-emerald-300",
    progressBg: "bg-emerald-500",
    confirmBtn:
      "bg-gradient-to-r from-emerald-700 to-teal-700 hover:brightness-110 shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/50 focus-visible:ring-emerald-400",
  },
  error: {
    borderAccent: "border-s-red-500",
    icon: FaTimes,
    iconBg: "bg-gradient-to-br from-red-700 to-rose-700 shadow-lg shadow-red-500/25",
    titleText: "text-red-700 dark:text-red-300",
    confirmBtn: DANGER_CONFIRM,
  },
  warning: {
    borderAccent: "border-s-amber-500",
    icon: FaExclamationTriangle,
    iconBg: "bg-gradient-to-br from-amber-600 to-orange-700 shadow-lg shadow-amber-500/25",
    titleText: "text-amber-700 dark:text-amber-300",
    confirmBtn: DANGER_CONFIRM,
  },
  info: {
    borderAccent: "border-s-indigo-500",
    icon: FaInfoCircle,
    iconBg: iconBadge,
    titleText: "text-indigo-700 dark:text-indigo-300",
    progressBg: "bg-gradient-to-r from-indigo-600 to-violet-600",
    confirmBtn:
      "bg-gradient-to-r from-indigo-600 to-violet-600 hover:brightness-110 shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 focus-visible:ring-indigo-400",
  },
};

const CLOSE_BUTTON = cn(
  "absolute top-2 end-2 w-11 h-11 flex items-center justify-center rounded-xl bg-surface-elevated hover:opacity-80 text-muted-foreground hover:text-foreground transition duration-150 active:scale-95 motion-reduce:active:scale-100 z-10 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
  focusRing
);

function TypeIcon({ styles }) {
  const Icon = styles.icon;
  return (
    <div
      className={cn(
        "flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center text-white",
        styles.iconBg
      )}
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
    </div>
  );
}

/**
 * With `onConfirm` or `actions` this is a blocking confirm dialog. Otherwise it is a corner
 * notice: success and info close by themselves, errors and warnings wait for the user.
 * Set `lang`, `dir` and the label props when the page is not in English.
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  message,
  actions,
  type = "info",
  onConfirm,
  confirmText = "Confirm",
  cancelText = "Cancel",
  closeLabel = "Close",
  loadingText = "Please wait...",
  lang,
  dir,
  zIndex = "z-50",
  loading = false,
}) {
  const [progress, setProgress] = useState(100);
  const [isClosing, setIsClosing] = useState(false);

  const isConfirmModal = Boolean(onConfirm || actions);
  const content = children || message;
  const styles = TYPE_STYLES[type] ?? TYPE_STYLES.info;
  const isUrgent = type === "error" || type === "warning";
  const autoClose = !isConfirmModal && !isUrgent;

  const handleClose = useCallback(() => {
    if (loading) return;
    setIsClosing(true);
    setTimeout(() => onClose(), 300);
  }, [onClose, loading]);

  useEffect(() => {
    if (!isOpen || !autoClose) {
      setProgress(100);
      setIsClosing(false);
      return;
    }

    const progressInterval = setInterval(() => {
      setProgress((prev) => Math.max(prev - 100 / 60, 0));
    }, 100);
    const timer = setTimeout(handleClose, 6000);

    return () => {
      clearTimeout(timer);
      clearInterval(progressInterval);
    };
  }, [isOpen, autoClose, handleClose]);

  // Radix Dialog already handles Escape for confirm dialogs.
  useEffect(() => {
    if (!isOpen || isConfirmModal) return;
    const handler = (e) => {
      if (e.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, isConfirmModal, handleClose]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (loading) return;
    try {
      await onConfirm();
    } finally {
      handleClose();
    }
  };

  if (isConfirmModal) {
    return (
      <Dialog.Root open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className={cn("fixed inset-0 bg-black/50 backdrop-blur-sm", zIndex)} />
          <Dialog.Content
            lang={lang}
            dir={dir}
            className={cn(
              "fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto",
              "bg-card backdrop-blur-md border border-border border-s-4 rounded-2xl shadow-2xl p-5 sm:p-6 overscroll-contain",
              styles.borderAccent,
              zIndex,
              focusRing
            )}
          >
            <Dialog.Close asChild>
              <button
                type="button"
                disabled={loading}
                className={CLOSE_BUTTON}
                aria-label={closeLabel}
              >
                <FaTimes className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </Dialog.Close>

            <div className="flex items-start gap-4 mb-3">
              <TypeIcon styles={styles} />
              <div className="flex-1 min-w-0 pe-8">
                <Dialog.Title className={cn("font-bold text-base sm:text-lg leading-tight mb-1 text-balance", styles.titleText)}>
                  {title}
                </Dialog.Title>
                <Dialog.Description asChild>
                  <div className="text-secondary-foreground text-sm leading-relaxed text-pretty">
                    {content}
                  </div>
                </Dialog.Description>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 mt-5 pt-4 border-t border-border">
              {actions ?? (
                <>
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={loading}
                    className={cn("min-h-11 px-4 py-2 rounded-xl border border-border bg-btn-secondary text-secondary-foreground hover:text-foreground font-semibold text-sm transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50", focusRing)}
                  >
                    {cancelText}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirm}
                    disabled={loading}
                    aria-busy={loading || undefined}
                    className={cn("inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2 rounded-xl text-white font-semibold text-sm transition duration-150 cursor-pointer disabled:cursor-wait disabled:opacity-70", styles.confirmBtn, focusRing)}
                  >
                    {loading && (
                      <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                    )}
                    {loading ? loadingText : confirmText}
                  </button>
                </>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  return (
    <div className={cn("fixed inset-0 pointer-events-none", zIndex)}>
      <div className="fixed inset-x-4 top-4 sm:inset-x-auto sm:end-6 md:end-8 pointer-events-auto sm:w-full sm:max-w-md md:max-w-lg lg:max-w-xl overscroll-contain">
        <div
          role={isUrgent ? "alert" : "status"}
          lang={lang}
          dir={dir}
          aria-labelledby="modal-title"
          className={cn(
            "relative bg-card backdrop-blur-md border border-border border-s-4 rounded-2xl shadow-2xl transform transition duration-200 ease-in",
            styles.borderAccent,
            isClosing
              ? "translate-x-full rtl:-translate-x-full opacity-0 scale-95"
              : "translate-x-0 opacity-100 scale-100 animate-slide-in-right"
          )}
        >
          <button type="button" onClick={handleClose} className={CLOSE_BUTTON} aria-label={closeLabel}>
            <FaTimes className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-4 mb-3">
              <TypeIcon styles={styles} />
              <div className="flex-1 min-w-0 pe-8">
                <h3
                  id="modal-title"
                  className={cn("text-base sm:text-lg font-bold mb-1.5 leading-tight", styles.titleText)}
                >
                  {title}
                </h3>
                {content && (
                  <div className="text-sm sm:text-base text-secondary-foreground leading-relaxed">{content}</div>
                )}
              </div>
            </div>

            {autoClose && (
              <div className="mt-4 h-1 bg-btn-secondary rounded-full overflow-hidden">
                <div
                  className={cn(
                    "h-full w-full origin-left rtl:origin-right transition-transform duration-100 ease-linear rounded-full",
                    styles.progressBg
                  )}
                  style={{ transform: `scaleX(${progress / 100})` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
