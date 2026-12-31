import { FaCopy, FaPen, FaTrash, FaUserGraduate, FaUserTie } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { Button, StatusBadge } from "@/components/ui/index.js";
import { getClassLabel } from "@/utils/institutes.js";
import { countStudents } from "@/utils/studentImport.js";

const ACTIONS = [
  { type: "teachers", label: "Teachers", icon: FaUserTie },
  { type: "copy", label: "Copy to next year", icon: FaCopy },
  { type: "edit", label: "Rename", icon: FaPen },
  { type: "delete", label: "Delete", icon: FaTrash, variant: "danger" },
];

/** One class. `onAct(type)` opens the dialog for an action of an owner or admin. */
export default function ClassCard({ item, canManage, onOpen, onAct }) {
  const { name, schoolYear, studentCount, teachers, isOwnClass } = item;
  const label = getClassLabel(item);
  return (
    <li className={cn(card, "flex flex-col gap-4 p-4 sm:p-5")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-foreground">
            <bdi className="break-words">{name}</bdi>
          </h2>
          <p className="text-sm tabular-nums text-muted-foreground">
            {schoolYear}, {countStudents(studentCount)}
          </p>
        </div>
        {isOwnClass && <StatusBadge variant="info">Your class</StatusBadge>}
      </div>
      <p className="text-sm text-secondary-foreground">
        {teachers.length > 0 ? `Teachers: ${teachers.map((teacher) => teacher.name).join(", ")}` : "No teacher yet"}
      </p>
      <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-4">
        <Button type="button" size="sm" variant="secondary" onClick={onOpen} aria-label={`Students of ${label}`}>
          <FaUserGraduate aria-hidden="true" />
          Students
        </Button>
        {canManage &&
          ACTIONS.map(({ type, label: text, icon: Icon, variant = "secondary" }) => (
            <Button key={type} type="button" size="sm" variant={variant} onClick={() => onAct(type)} aria-label={`${text}: ${label}`}>
              <Icon aria-hidden="true" />
              {text}
            </Button>
          ))}
      </div>
    </li>
  );
}
