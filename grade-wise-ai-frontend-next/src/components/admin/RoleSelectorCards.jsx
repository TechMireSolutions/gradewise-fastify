"use client";

import { FaCheck } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { ROLE_LABELS, getRoleBadgeColor } from "@/utils/roleDisplay.js";
import { ROLE_ICON_MAP } from "@/components/ui/roleIcons.js";

const ROLE_CARDS = [
  {
    id: "student",
    name: ROLE_LABELS.student,
    shortDesc: "Takes timed assessments, receives AI feedback and study guides.",
    longDesc:
      "Can take assigned timed exams, review XAI justifications, and access personalized study guides.",
    badgeClass: getRoleBadgeColor("student"),
    activeClass: "border-emerald-500 bg-emerald-500/10 shadow-emerald-500/10",
  },
  {
    id: "instructor",
    name: ROLE_LABELS.instructor,
    shortDesc: "Links resources, designs assessments, enrolls students.",
    longDesc:
      "Can author assessments, attach course resource links, enroll students, and view performance analytics.",
    badgeClass: getRoleBadgeColor("instructor"),
    activeClass: "border-indigo-500 bg-indigo-500/10 shadow-indigo-500/10",
  },
  {
    id: "admin",
    name: ROLE_LABELS.admin,
    shortDesc: "Platform administration, KPI monitoring, user management.",
    longDesc:
      "Can manage platform users, promote/demote roles, inspect system KPIs, and audit assessments.",
    badgeClass: getRoleBadgeColor("admin"),
    activeClass: "border-red-500 bg-red-500/10 shadow-red-500/10",
  },
];

export default function RoleSelectorCards({
  value,
  onChange,
  currentRole,
  layout = "grid",
  ariaLabel = "Platform Role Selection",
}) {
  if (layout === "list") {
    return (
      <div role="radiogroup" aria-label={ariaLabel} className="space-y-3">
        {ROLE_CARDS.map((roleOpt) => {
          const isSelected = value === roleOpt.id;
          const isCurrent = currentRole === roleOpt.id;
          const IconComponent = ROLE_ICON_MAP[roleOpt.id];
          return (
            <button
              key={roleOpt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(roleOpt.id)}
              className={cn(
                "w-full p-4 rounded-xl border text-start transition duration-200 cursor-pointer flex items-start gap-3.5 relative",
                isSelected
                  ? roleOpt.activeClass
                  : "border-border bg-input hover:bg-surface-elevated hover:border-accent/30",
                focusRing
              )}
            >
              <span
                className={cn(
                  "p-2 rounded-lg border text-sm flex-shrink-0 mt-0.5",
                  roleOpt.badgeClass
                )}
              >
                <IconComponent className="w-4 h-4" aria-hidden="true" />
              </span>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-bold text-sm text-foreground">{roleOpt.name}</span>
                  {isCurrent && (
                    <span className="text-xs uppercase font-semibold px-2 py-0.5 rounded-xl bg-input border border-border text-muted-foreground">
                      Current
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed text-pretty">
                  {roleOpt.longDesc}
                </p>
              </div>

              <div className="flex items-center self-center flex-shrink-0 ms-2">
                <div
                  className={cn(
                    "w-5 h-5 rounded-full border flex items-center justify-center transition-colors",
                    isSelected
                      ? "border-indigo-500 bg-indigo-500 text-white"
                      : "border-border bg-card"
                  )}
                >
                  {isSelected && <FaCheck className="w-2.5 h-2.5 text-white" aria-hidden="true" />}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="grid grid-cols-1 sm:grid-cols-3 gap-3"
    >
      {ROLE_CARDS.map((opt) => {
        const isSelected = value === opt.id;
        const IconComponent = ROLE_ICON_MAP[opt.id];
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(opt.id)}
            className={cn(
              "p-3 rounded-xl border text-start transition duration-200 cursor-pointer relative",
              isSelected
                ? opt.activeClass
                : "border-border bg-input hover:bg-surface-elevated hover:border-accent/30",
              focusRing
            )}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className={cn("p-1.5 rounded-lg border text-xs", opt.badgeClass)}>
                <IconComponent className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              {isSelected && (
                <FaCheck className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
              )}
            </div>
            <div className="font-semibold text-sm text-foreground mb-1">{opt.name}</div>
            <p className="text-xs text-muted-foreground leading-snug line-clamp-2 text-pretty">
              {opt.shortDesc}
            </p>
          </button>
        );
      })}
    </div>
  );
}
