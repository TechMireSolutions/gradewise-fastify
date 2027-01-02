"use client";

import Link from "next/link";
import { ActionMenu } from "@/components/ui/index.js";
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

/** One row of the "More" menu. */
const menuItem = (action, props) => {
  const { label, icon, tone } = ACTIONS[action];
  return { key: action, label, icon, tone, ...props };
};

export default function AssessmentActionButtons({
  assessment,
  mode = "chips",
  cloningId,
  onClone,
  onOpenPaper,
  onRequestDelete,
  className,
}) {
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

      <ActionMenu
        label={`More actions for ${assessment.title}`}
        className={cn(chip, "min-w-11 px-2.5")}
        items={[
          menuItem("edit", { href: actionHref("edit", assessment) }),
          assessment.is_executed && menuItem("preview", { href: actionHref("preview", assessment) }),
          canPaper && menuItem("paper", { label: "Physical Paper", onSelect: () => onOpenPaper(assessment) }),
          canClone &&
            menuItem("clone", { ...(isCloning && { label: "Cloning..." }), disabled: isCloning, onSelect: () => onClone(assessment.id) }),
          canDelete && menuItem("delete", { onSelect: () => onRequestDelete(assessment) }),
        ]}
      />
    </div>
  );
}
