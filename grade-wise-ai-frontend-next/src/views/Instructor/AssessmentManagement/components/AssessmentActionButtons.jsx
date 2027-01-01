"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { moveFocusWithArrows } from "@/utils/arrowKeys.js";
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

const ACTIONS = {
  view: { path: "", label: "View", describe: "View", icon: FaEye },
  enroll: { path: "/enroll", label: "Enroll", describe: "Enroll in", icon: FaUserPlus },
  edit: { path: "/edit", label: "Edit", describe: "Edit", icon: FaEdit },
  preview: { path: "/preview", label: "Preview", describe: "Preview", icon: FaBinoculars },
  analytics: { path: "/analytics", label: "Analytics", describe: "Analytics for", icon: FaChartBar },
  paper: { label: "Paper", describe: "Physical paper for", icon: FaFilePdf },
  clone: { label: "Clone", describe: "Clone", icon: FaCopy },
  delete: { label: "Delete", describe: "Delete", icon: FaTrash, tone: "danger" },
};

const actionHref = (action, assessment) => `/instructor/assessments/${assessment.id}${ACTIONS[action].path}`;

/** One chip: a link for page actions, a button when `onClick` is given. */
function ActionChip({ action, assessment, label, className, onClick, disabled }) {
  const { icon: Icon, tone, describe, label: defaultLabel } = ACTIONS[action];
  const props = {
    className: cn(chip, tone && chipTone[tone], className, focusRing),
    "aria-label": `${describe} ${assessment.title}`,
    children: (
      <>
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label ?? defaultLabel}</span>
      </>
    ),
  };

  return onClick ? (
    <button type="button" onClick={onClick} disabled={disabled} {...props} />
  ) : (
    <Link href={actionHref(action, assessment)} {...props} />
  );
}

/** One row of the "More" menu: a link when `href` is given, otherwise a button. */
function MenuItem({ action, label, iconClassName, className, href, ...props }) {
  const { icon: Icon, label: defaultLabel } = ACTIONS[action];
  const Component = href ? Link : "button";
  return (
    <Component
      role="menuitem"
      tabIndex={-1}
      {...(href ? { href } : { type: "button" })}
      {...props}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 min-h-11 text-sm font-medium transition-colors cursor-pointer text-start disabled:opacity-50 disabled:cursor-not-allowed",
        className ?? "text-secondary-foreground hover:text-foreground hover:bg-surface-elevated",
        focusRing
      )}
    >
      <Icon className={cn("w-3.5 h-3.5 shrink-0", iconClassName)} aria-hidden="true" />
      <span>{label ?? defaultLabel}</span>
    </Component>
  );
}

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

  // Opening the menu moves focus into it, as screen reader and keyboard users expect.
  const isMenuShown = menuOpen && menuPos !== null;
  useEffect(() => {
    if (isMenuShown) menuRef.current?.querySelector('[role="menuitem"]')?.focus({ preventScroll: true });
  }, [isMenuShown]);

  if (!assessment) return null;

  const isGrid = mode === "grid";
  // An institute may let its admins only look at what teachers made.
  if (assessment.can_edit === false) {
    return (
      <div className={cn("flex gap-2", isGrid && "border-t border-border/60 pt-2", className)}>
        {["view", assessment.is_executed && "analytics"].filter(Boolean).map((action) => (
          <ActionChip key={action} action={action} assessment={assessment} className={cn(isGrid && "flex-1")} />
        ))}
      </div>
    );
  }

  // The teacher of an assigned subject writes it; a manager sets the students and times.
  const canManage = assessment.can_manage !== false;
  const isReady = assessment.is_ready !== false;
  const canDelete = canManage && Boolean(onRequestDelete);
  const canPaper = isReady && Boolean(onOpenPaper);
  const canClone = Boolean(onClone);
  const isCloning = cloningId === assessment.id;

  const closeMenuAnd = (run) => () => {
    setMenuOpen(false);
    run?.();
  };

  // Mobile & Card Grid layout — keeps Delete isolated at the bottom
  if (isGrid) {
    return (
      <div className={cn("space-y-2 pt-2 border-t border-border/60 text-sm", className)}>
        <div className="grid grid-cols-2 gap-2">
          <ActionChip action="view" assessment={assessment} className="min-h-11 justify-center" />
          {canManage && <ActionChip action="enroll" assessment={assessment} className="min-h-11 justify-center" />}
          <ActionChip action="edit" assessment={assessment} className="min-h-11 justify-center" />
          {isReady && <ActionChip action="preview" assessment={assessment} className="min-h-11 justify-center" />}

          {assessment.is_executed && (
            <ActionChip
              action="analytics"
              label="Student Analytics"
              assessment={assessment}
              className="col-span-2 min-h-11 justify-center"
            />
          )}

          {canPaper && (
            <ActionChip
              action="paper"
              assessment={assessment}
              onClick={() => onOpenPaper(assessment)}
              className={cn("min-h-11 justify-center", !canClone && "col-span-2")}
            />
          )}

          {canClone && (
            <ActionChip
              action="clone"
              label={isCloning ? "Cloning..." : undefined}
              assessment={assessment}
              onClick={() => onClone(assessment.id)}
              disabled={isCloning}
              className={cn("min-h-11 justify-center", !canPaper && "col-span-2")}
            />
          )}
        </div>

        {canDelete && (
          <div className="pt-2 border-t border-border/60">
            <ActionChip
              action="delete"
              assessment={assessment}
              onClick={() => onRequestDelete(assessment)}
              className="w-full min-h-11 justify-center"
            />
          </div>
        )}
      </div>
    );
  }

  // Desktop Table row layout — primary actions inline + More (⋯) overflow menu
  return (
    <div className={cn("flex items-center gap-1.5 whitespace-nowrap", className)}>
      <ActionChip action="view" assessment={assessment} />
      {canManage && <ActionChip action="enroll" assessment={assessment} />}
      {isReady && <ActionChip action={assessment.is_executed ? "analytics" : "preview"} assessment={assessment} />}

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
            onKeyDown={(event) => {
              if (event.key === "Tab") setMenuOpen(false);
              else moveFocusWithArrows(event, "menuitem");
            }}
            aria-label={`Actions for ${assessment.title}`}
            style={{
              position: "fixed",
              top: menuPos.top,
              left: menuPos.left,
              width: 200,
              transform: menuPos.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-[90] rounded-lg border border-border bg-card/95 p-1.5"
          >
            <MenuItem
              action="edit"
              href={actionHref("edit", assessment)}
              onClick={closeMenuAnd()}
              iconClassName="text-primary"
            />

            {assessment.is_executed && (
              <MenuItem
                action="preview"
                href={actionHref("preview", assessment)}
                onClick={closeMenuAnd()}
                iconClassName="text-primary"
              />
            )}

            {canPaper && (
              <MenuItem
                action="paper"
                label="Physical Paper"
                onClick={closeMenuAnd(() => onOpenPaper(assessment))}
                iconClassName="text-primary"
              />
            )}

            {canClone && (
              <MenuItem
                action="clone"
                label={isCloning ? "Cloning..." : undefined}
                disabled={isCloning}
                onClick={closeMenuAnd(() => onClone(assessment.id))}
                iconClassName="text-primary"
              />
            )}

            {canDelete && (
              <>
                <div className="my-1 border-t border-border" role="separator" />
                <MenuItem
                  action="delete"
                  onClick={closeMenuAnd(() => onRequestDelete(assessment))}
                  className="text-red-700 dark:text-red-400 hover:bg-red-500/15"
                />
              </>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
