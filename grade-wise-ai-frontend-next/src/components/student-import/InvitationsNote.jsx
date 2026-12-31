import { FaEnvelope } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { statusTone } from "@/lib/ui.js";
import { countStudents } from "@/utils/studentImport.js";

/** Says that invitations are on their way, and how many wait for the next day's allowance. */
export default function InvitationsNote({ count, later }) {
  if (count === 0) return null;
  return (
    <div role="status" className={cn("flex items-start gap-3 rounded-lg border p-4 text-sm", statusTone.info)}>
      <FaEnvelope className="mt-1 shrink-0" aria-hidden="true" />
      <p className="text-pretty">
        Emails to {countStudents(count)} are being sent, about one a second.
        {later > 0 && ` Today's sending limit is reached, so ${countStudents(later)} will get theirs on a later day.`} The
        Registered Students list on the Students page shows who has been invited.
      </p>
    </div>
  );
}
