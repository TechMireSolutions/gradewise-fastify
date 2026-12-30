"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { chip, chipTone, focusRing } from "@/lib/ui.js";
import {
  FaEye,
  FaUserPlus,
  FaEdit,
  FaTrash,
  FaChartBar,
  FaFilePdf,
  FaCopy,
  FaBinoculars,
  FaEllipsisH,
} from "react-icons/fa";

export default function AssessmentActionButtons({
  assessment,
  mode = "chips",
  cloningId,
  onClone,
  onOpenPaper,
  onRequestDelete,
  className,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;

    const updatePosition = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const menuWidth = 200;
      const estimatedHeight = 250;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
      const top = openUpward ? Math.max(8, rect.top - 8) : Math.min(window.innerHeight - 8, rect.bottom + 8);
      const isRtl = document.dir === "rtl";
      let left = isRtl ? rect.left : rect.right - menuWidth;
      left = Math.max(8, Math.min(left, window.innerWidth - menuWidth - 8));
      setMenuPos({ top, left, openUpward });
    };

    updatePosition();

    const handlePointerDown = (e) => {
      if (
        menuRef.current?.contains(e.target) ||
        triggerRef.current?.contains(e.target)
      ) {
        return;
      }
      setMenuOpen(false);
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => setMenuOpen(false);

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [menuOpen]);

  if (!assessment) return null;

  const isGrid = mode === "grid";
  const canDelete = Boolean(onRequestDelete);
  const canPaper = Boolean(onOpenPaper);
  const canClone = Boolean(onClone);
  const isCloning = cloningId === assessment.id;

  const menuItemClass = cn(
    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 min-h-11 text-sm font-medium text-secondary-foreground hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer text-start",
    focusRing
  );

  // Mobile & Card Grid layout — keeps Delete isolated at the bottom
  if (isGrid) {
    return (
      <div className={cn("space-y-2 pt-2 border-t border-border/60 text-sm", className)}>
        <div className="grid grid-cols-2 gap-2">
          <Link
            href={`/instructor/assessments/${assessment.id}`}
            className={cn(chip, chipTone.indigo, "min-h-11 justify-center", focusRing)}
            aria-label={`View ${assessment.title}`}
          >
            <FaEye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View</span>
          </Link>

          <Link
            href={`/instructor/assessments/${assessment.id}/enroll`}
            className={cn(chip, chipTone.emerald, "min-h-11 justify-center", focusRing)}
            aria-label={`Enroll in ${assessment.title}`}
          >
            <FaUserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Enroll</span>
          </Link>

          <Link
            href={`/instructor/assessments/${assessment.id}/edit`}
            className={cn(chip, chipTone.violet, "min-h-11 justify-center", focusRing)}
            aria-label={`Edit ${assessment.title}`}
          >
            <FaEdit className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Edit</span>
          </Link>

          <Link
            href={`/instructor/assessments/${assessment.id}/preview`}
            className={cn(chip, chipTone.sky, "min-h-11 justify-center", focusRing)}
            aria-label={`Preview ${assessment.title}`}
          >
            <FaBinoculars className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Preview</span>
          </Link>

          {assessment.is_executed && (
            <Link
              href={`/instructor/assessments/${assessment.id}/analytics`}
              className={cn(chip, chipTone.amber, "col-span-2 min-h-11 justify-center", focusRing)}
              aria-label={`Analytics for ${assessment.title}`}
            >
              <FaChartBar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Student Analytics</span>
            </Link>
          )}

          {canPaper && (
            <button
              type="button"
              onClick={() => onOpenPaper(assessment)}
              className={cn(chip, chipTone.sky, "min-h-11 justify-center", !canClone && "col-span-2", focusRing)}
              aria-label={`Physical paper for ${assessment.title}`}
            >
              <FaFilePdf className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Paper</span>
            </button>
          )}

          {canClone && (
            <button
              type="button"
              onClick={() => onClone(assessment.id)}
              disabled={isCloning}
              className={cn(chip, chipTone.violet, "min-h-11 justify-center", !canPaper && "col-span-2", focusRing)}
              aria-label={`Clone ${assessment.title}`}
            >
              <FaCopy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isCloning ? "Cloning..." : "Clone"}</span>
            </button>
          )}
        </div>

        {canDelete && (
          <div className="pt-2 border-t border-border/60">
            <button
              type="button"
              onClick={() => onRequestDelete(assessment)}
              className={cn(chip, chipTone.danger, "w-full min-h-11 justify-center", focusRing)}
              aria-label={`Delete ${assessment.title}`}
            >
              <FaTrash className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // Desktop Table row layout — primary actions inline + More (⋯) overflow menu
  return (
    <div className={cn("flex items-center gap-1.5 whitespace-nowrap", className)}>
      <Link
        href={`/instructor/assessments/${assessment.id}`}
        className={cn(chip, chipTone.indigo, focusRing)}
        aria-label={`View ${assessment.title}`}
      >
        <FaEye className="w-3.5 h-3.5" aria-hidden="true" />
        <span>View</span>
      </Link>

      <Link
        href={`/instructor/assessments/${assessment.id}/enroll`}
        className={cn(chip, chipTone.emerald, focusRing)}
        aria-label={`Enroll in ${assessment.title}`}
      >
        <FaUserPlus className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Enroll</span>
      </Link>

      {assessment.is_executed ? (
        <Link
          href={`/instructor/assessments/${assessment.id}/analytics`}
          className={cn(chip, chipTone.amber, focusRing)}
          aria-label={`Analytics for ${assessment.title}`}
        >
          <FaChartBar className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Analytics</span>
        </Link>
      ) : (
        <Link
          href={`/instructor/assessments/${assessment.id}/preview`}
          className={cn(chip, chipTone.sky, focusRing)}
          aria-label={`Preview ${assessment.title}`}
        >
          <FaBinoculars className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Preview</span>
        </Link>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`More actions for ${assessment.title}`}
        className={cn(chip, "min-w-11 px-2.5", focusRing)}
      >
        <FaEllipsisH className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {menuOpen &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${assessment.title}`}
            style={{
              position: "fixed",
              top: menuPos.top,
              left: menuPos.left,
              width: 200,
              transform: menuPos.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-[90] rounded-xl border border-border bg-card/95 p-1.5 shadow-2xl backdrop-blur-xl"
          >
            <Link
              role="menuitem"
              href={`/instructor/assessments/${assessment.id}/edit`}
              onClick={() => setMenuOpen(false)}
              className={menuItemClass}
            >
              <FaEdit className="w-3.5 h-3.5 text-violet-700 dark:text-violet-400 shrink-0" aria-hidden="true" />
              <span>Edit</span>
            </Link>

            {assessment.is_executed && (
              <Link
                role="menuitem"
                href={`/instructor/assessments/${assessment.id}/preview`}
                onClick={() => setMenuOpen(false)}
                className={menuItemClass}
              >
                <FaBinoculars className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>Preview</span>
              </Link>
            )}

            {canPaper && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPaper(assessment);
                }}
                className={menuItemClass}
              >
                <FaFilePdf className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                <span>Physical Paper</span>
              </button>
            )}

            {canClone && (
              <button
                type="button"
                role="menuitem"
                disabled={isCloning}
                onClick={() => {
                  setMenuOpen(false);
                  onClone(assessment.id);
                }}
                className={cn(menuItemClass, "disabled:opacity-50 disabled:cursor-not-allowed")}
              >
                <FaCopy className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                <span>{isCloning ? "Cloning..." : "Clone"}</span>
              </button>
            )}

            {canDelete && (
              <>
                <div className="my-1 border-t border-border" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onRequestDelete(assessment);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 min-h-11 text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-500/15 transition-colors cursor-pointer text-start",
                    focusRing
                  )}
                >
                  <FaTrash className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
