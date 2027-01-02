"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { FaTimes } from "react-icons/fa";
import useAreaAboveKeyboard from "@/hooks/useAreaAboveKeyboard.js";
import useReturnFocus from "@/hooks/useReturnFocus.js";
import { cn } from "@/lib/cn.js";
import { focusRing, iconBadge } from "@/lib/ui.js";

/**
 * Shared accessible modal shell powered by Radix UI Dialog.
 * Provides consistent backdrop, Escape/outside-click dismissal, focus trap,
 * sticky header, 44x44px close button, and overscroll containment.
 */
export default function DialogShell({
  isOpen,
  onClose,
  title,
  subtitle,
  badge,
  icon,
  iconClassName = iconBadge,
  titleClassName = "text-foreground",
  borderClassName = "border-border",
  maxWidth = "max-w-xl",
  zIndex = "z-50",
  preventClose = false,
  children,
}) {
  const returnFocus = useReturnFocus(isOpen);
  const areaAboveKeyboard = useAreaAboveKeyboard();
  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !preventClose) onClose?.();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          className={cn("fixed inset-0 bg-black/80", zIndex)}
        />
        <Dialog.Content
          style={areaAboveKeyboard}
          onCloseAutoFocus={returnFocus}
          onInteractOutside={(e) => {
            if (preventClose) e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (preventClose) e.preventDefault();
          }}
          {...(subtitle ? {} : { "aria-describedby": undefined })}
          className={cn(
            "fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
            "w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] max-h-[92dvh] overflow-y-auto overscroll-contain",
            "rounded-xl border bg-card flex flex-col focus-visible:outline-hidden",
            maxWidth,
            borderClassName,
            zIndex
          )}
        >
          {/* Sticky Header */}
          <div className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-border bg-input/95 px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex items-center gap-3 min-w-0">
              {icon && (
                <span
                  className={cn(
                    "flex shrink-0 items-center justify-center rounded-lg",
                    iconClassName
                  )}
                >
                  {icon}
                </span>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Dialog.Title
                    className={cn(
                      "text-xl font-semibold truncate text-balance",
                      titleClassName
                    )}
                  >
                    {title}
                  </Dialog.Title>
                  {badge}
                </div>
                {subtitle && (
                  <Dialog.Description className="mt-0.5 truncate text-xs text-muted-foreground">
                    {subtitle}
                  </Dialog.Description>
                )}
              </div>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                disabled={preventClose}
                aria-label="Close dialog"
                className={cn(
                  "min-h-11 min-w-11 shrink-0 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-btn-secondary transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
                  focusRing
                )}
              >
                <FaTimes className="w-4 h-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
