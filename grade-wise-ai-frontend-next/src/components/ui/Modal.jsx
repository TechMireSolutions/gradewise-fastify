"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn.js";
import { focusRing, iconBadge } from "@/lib/ui.js";
import { useEffect, useState, useCallback } from "react";
import { FaCheck, FaTimes, FaExclamationTriangle, FaInfoCircle } from "react-icons/fa";

function Modal({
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
  zIndex = "z-50",
  loading = false,
  closeOnConfirm = true,
}) {
  const [progress, setProgress] = useState(100);
  const [isClosing, setIsClosing] = useState(false);

  const isConfirmModal = typeof onConfirm === "function" || Boolean(actions);
  const content = children || message;

  const handleClose = useCallback(() => {
    if (loading) return;
    setIsClosing(true);
    setTimeout(() => onClose(), 300);
  }, [onClose, loading]);

  // Errors and warnings stay until the user dismisses them; only success/info notices auto-close.
  const autoClose = !isConfirmModal && type !== "error" && type !== "warning";

  // Auto close ONLY for non-confirm success/info notices
  useEffect(() => {
    if (!isOpen || !autoClose) {
      setProgress(100);
      setIsClosing(false);
      return;
    }

    const progressInterval = setInterval(() => {
      setProgress((prev) => Math.max(prev - 100 / 60, 0));
    }, 100);

    const timer = setTimeout(() => {
      handleClose();
    }, 6000);

    return () => {
      clearTimeout(timer);
      clearInterval(progressInterval);
    };
  }, [isOpen, autoClose, handleClose]);

  // Escape key handler (Radix Dialog already handles Escape for confirm dialogs)
  useEffect(() => {
    if (!isOpen || isConfirmModal) return;
    const handler = (e) => { if (e.key === "Escape") handleClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, isConfirmModal, handleClose]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (loading) return;
    try {
      await onConfirm();
    } finally {
      if (closeOnConfirm) handleClose();
    }
  };

  const getTypeStyles = () => {
    switch (type) {
      case "success":
        return {
          borderAccent: "border-s-emerald-500",
          icon: <FaCheck className="w-4 h-4" />,
          iconBg: "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/25",
          titleText: "text-emerald-700 dark:text-emerald-300",
          progressBg: "bg-emerald-500",
          confirmBtn: "bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/50 focus-visible:ring-emerald-400",
        };
      case "error":
        return {
          borderAccent: "border-s-red-500",
          icon: <FaTimes className="w-4 h-4" />,
          iconBg: "bg-gradient-to-br from-red-500 to-rose-600 shadow-lg shadow-red-500/25",
          titleText: "text-red-700 dark:text-red-300",
          progressBg: "bg-red-500",
          confirmBtn: "bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 hover:to-rose-500 shadow-lg shadow-red-500/30 hover:shadow-red-500/50 focus-visible:ring-red-400",
        };
      case "warning":
        return {
          borderAccent: "border-s-amber-500",
          icon: <FaExclamationTriangle className="w-4 h-4" />,
          iconBg: "bg-gradient-to-br from-amber-500 to-orange-600 shadow-lg shadow-amber-500/25",
          titleText: "text-amber-700 dark:text-amber-300",
          progressBg: "bg-amber-500",
          confirmBtn: "bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 hover:to-rose-500 shadow-lg shadow-red-500/30 hover:shadow-red-500/50 focus-visible:ring-red-400",
        };
      default:
        return {
          borderAccent: "border-s-indigo-500",
          icon: <FaInfoCircle className="w-4 h-4" />,
          iconBg: iconBadge,
          titleText: "text-indigo-700 dark:text-indigo-300",
          progressBg: "bg-gradient-to-r from-indigo-500 to-violet-600",
          confirmBtn: "bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-400 hover:to-violet-500 shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 focus-visible:ring-indigo-400",
        };
    }
  };

  const styles = getTypeStyles();
  const ariaRole = isConfirmModal ? "dialog" : (type === "error" || type === "warning") ? "alert" : "status";

  if (isConfirmModal) {
    return (
      <Dialog.Root open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className={cn("fixed inset-0 bg-black/50 backdrop-blur-sm", zIndex)} />
          <Dialog.Content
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
                className={cn("absolute top-2 end-2 w-11 h-11 flex items-center justify-center rounded-xl bg-surface-elevated hover:opacity-80 text-muted-foreground hover:text-foreground transition duration-150 active:scale-95 motion-reduce:active:scale-100 z-10 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50", focusRing)}
                aria-label="Close dialog"
              >
                <FaTimes className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </Dialog.Close>

            <div className="flex items-start gap-4 mb-3">
              <div className={cn("flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center text-white text-xl sm:text-2xl font-bold", styles.iconBg)}>
                {styles.icon}
              </div>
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
                    {loading ? "Processing..." : confirmText}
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
    <div className={`fixed inset-0 ${zIndex} pointer-events-none`}>
      <div className="fixed inset-x-4 top-4 sm:inset-x-auto sm:end-6 md:end-8 pointer-events-auto sm:w-full sm:max-w-md md:max-w-lg lg:max-w-xl overscroll-contain">
        <div
          role={ariaRole}
          aria-modal={isConfirmModal ? "true" : undefined}
          aria-labelledby="modal-title"
          className={`
            relative bg-card backdrop-blur-md border border-border border-s-4 ${styles.borderAccent}
            rounded-2xl shadow-2xl
            transform transition duration-200 ease-in
            ${isClosing
              ? "translate-x-full rtl:-translate-x-full opacity-0 scale-95"
              : "translate-x-0 opacity-100 scale-100 animate-slide-in-right"
            }
          `}
        >
          {/* Close Button — 44×44px touch target */}
          <button
            type="button"
            onClick={handleClose}
            className={cn("absolute top-2 end-2 w-11 h-11 flex items-center justify-center rounded-xl bg-surface-elevated hover:opacity-80 text-muted-foreground hover:text-foreground transition duration-150 active:scale-95 motion-reduce:active:scale-100 z-10 cursor-pointer", focusRing)}
            aria-label="Close notification"
          >
            <FaTimes className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {/* Content Area */}
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-4 mb-3">
              {/* Icon Badge */}
              <div
                className={`
                  flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-xl ${styles.iconBg}
                  flex items-center justify-center text-white text-xl sm:text-2xl font-bold
                `}
              >
                {styles.icon}
              </div>

              {/* Text Content */}
              <div className="flex-1 min-w-0 pe-8">
                <h3
                  id="modal-title"
                  className={`text-base sm:text-lg font-bold ${styles.titleText} mb-1.5 leading-tight`}
                >
                  {title}
                </h3>
                {content && (
                  <div className={cn("text-sm", "sm:text-base", "text-secondary-foreground", "leading-relaxed")}>
                    {content}
                  </div>
                )}
              </div>
            </div>

            {/* ACTION BUTTONS (ONLY FOR CONFIRM MODALS) */}
            {isConfirmModal && (
              actions ? (
                <div className="mt-5 pt-4 border-t border-border">
                  {actions}
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 mt-5 pt-4 border-t border-border">
                  <button
                    onClick={handleClose}
                    disabled={loading}
                    className={cn("w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl bg-btn-secondary hover:bg-surface-elevated border border-border text-secondary-foreground hover:text-foreground text-sm font-medium transition duration-200 active:scale-95 motion-reduce:active:scale-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed", focusRing)}
                  >
                    {cancelText}
                  </button>

                  <button
                    onClick={handleConfirm}
                    disabled={loading}
                    className={`
                      w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl text-white text-sm font-semibold
                      transition duration-200 active:scale-95 motion-reduce:active:scale-100
                      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1
                      cursor-pointer disabled:opacity-60 disabled:cursor-wait disabled:active:scale-100
                      ${styles.confirmBtn}
                    `}
                  >
                    {loading ? "Working..." : confirmText}
                  </button>
                </div>
              )
            )}

            {/* PROGRESS BAR (ONLY FOR AUTO-CLOSE MODALS) */}
            {autoClose && (
              <div className="mt-4 h-1 bg-btn-secondary rounded-full overflow-hidden">
                <div
                  className={`h-full w-full origin-left rtl:origin-right ${styles.progressBg} transition-transform duration-100 ease-linear rounded-full`}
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

export default Modal;
