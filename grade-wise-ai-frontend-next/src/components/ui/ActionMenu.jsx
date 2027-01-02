"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { FaEllipsisH } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { moveFocusWithArrows } from "@/utils/arrowKeys.js";

const WIDTH = 200;
const WIDTH_WITH_HINTS = 260;
const EDGE = 8;

/**
 * Where the menu goes: below its button, or above it when there is no room, and never outside the screen. Null when
 * the button itself is out of view.
 */
function getPlace(button, { itemCount, width }) {
  const rect = button.getBoundingClientRect();
  if (rect.bottom < 0 || rect.top > window.innerHeight) return null;
  const height = itemCount * 44 + 30;
  const isAbove = window.innerHeight - rect.bottom < height && rect.top > height;
  const start = document.dir === "rtl" ? rect.left : rect.right - width;
  return {
    position: "fixed",
    width,
    top: isAbove ? rect.top - EDGE : rect.bottom + EDGE,
    left: Math.max(EDGE, Math.min(start, window.innerWidth - width - EDGE)),
    transform: isAbove ? "translateY(-100%)" : undefined,
  };
}

/** One row: a link when `href` is given, otherwise a button. */
function MenuItem({ icon: Icon, label, hint, href, tone, disabled, onSelect }) {
  const Component = href ? Link : "button";
  const isDanger = tone === "danger";
  return (
    <>
      {isDanger && <div className="my-1 border-t border-border" role="separator" />}
      <Component
        role="menuitem"
        tabIndex={-1}
        {...(href ? { href } : { type: "button", disabled })}
        onClick={onSelect}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 min-h-11 text-sm font-medium transition-colors cursor-pointer text-start disabled:opacity-50 disabled:cursor-not-allowed",
          isDanger ? "text-red-700 dark:text-red-400 hover:bg-red-500/15" : "text-secondary-foreground hover:text-foreground hover:bg-surface-elevated",
          focusRing
        )}
      >
        <Icon className={cn("w-3.5 h-3.5 shrink-0", !isDanger && "text-primary")} aria-hidden="true" />
        <span>
          {label}
          {hint && <span className="mt-0.5 block text-xs font-normal text-muted-foreground text-pretty">{hint}</span>}
        </span>
      </Component>
    </>
  );
}

/**
 * A ⋯ button that opens a menu. `items` is `[{ key, label, hint, icon, href or onSelect, disabled, tone }]`; empty
 * places are left out, and `tone: "danger"` sets an item apart. `onSelect` runs after the menu has closed.
 */
export default function ActionMenu({ label, items, disabled, className }) {
  const [place, setPlace] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const shown = items.filter(Boolean);
  const isOpen = place !== null;
  const hintCount = shown.filter(({ hint }) => hint).length;
  // A hint takes the room of about one more item.
  const itemCount = shown.length + hintCount;
  const width = hintCount > 0 ? WIDTH_WITH_HINTS : WIDTH;
  const close = () => setPlace(null);

  // Opening the menu moves focus into it, as screen reader and keyboard users expect.
  useEffect(() => {
    if (isOpen) menuRef.current?.querySelector('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = ({ target }) => {
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setPlace(null);
    };
    const handleKeyDown = ({ key }) => {
      if (key !== "Escape") return;
      setPlace(null);
      triggerRef.current?.focus();
    };
    // The page may still be moving when the menu opens, so the menu goes along with its button.
    const handleMove = () => setPlace(triggerRef.current && getPlace(triggerRef.current, { itemCount, width }));

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleMove, true);
    window.addEventListener("resize", handleMove);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleMove, true);
      window.removeEventListener("resize", handleMove);
    };
  }, [isOpen, itemCount, width]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setPlace(isOpen ? null : getPlace(triggerRef.current, { itemCount, width }))}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={label}
        disabled={disabled}
        className={cn(className, focusRing)}
      >
        <FaEllipsisH className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            onKeyDown={(event) => {
              if (event.key === "Tab") close();
              else moveFocusWithArrows(event, "menuitem");
            }}
            style={place}
            className="z-[90] rounded-lg border border-border bg-card p-1.5"
          >
            {shown.map(({ key, onSelect, ...item }) => (
              <MenuItem
                key={key}
                {...item}
                onSelect={() => {
                  close();
                  // A dialog that this opens gives the focus back to the button.
                  triggerRef.current?.focus({ preventScroll: true });
                  onSelect?.();
                }}
              />
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
