"use client";

import { useState } from "react";
import { FaEnvelope, FaUserPlus, FaUserTie } from "react-icons/fa";
import { z } from "zod";
import {
  cancelInvitationApi,
  changeStaffRoleApi,
  inviteStaffApi,
  removeStaffApi,
  resendInvitationApi,
} from "@/features/institutes/api.js";
import useInstituteActions from "@/hooks/useInstituteActions.js";
import { useInstituteStaff } from "@/hooks/useInstitutes.js";
import { CardListSkeleton, DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { Button, ErrorState, FormDialog, Modal, StatusBadge } from "@/components/ui/index.js";
import { inviteStaffSchema } from "@/schemas/instituteSchemas.js";
import { formatDate } from "@/utils/formatDate.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getStaffRoleOptions, getSuccessors, INSTITUTE_ROLE_LABELS } from "@/utils/institutes.js";
import PersonRow from "./PersonRow.jsx";
import RemoveStaffDialog from "./RemoveStaffDialog.jsx";

const describeSending = ({ isLater }) =>
  isLater ? "Today's sending limit is reached, so the invitation goes out on a later day." : "The invitation is on its way.";

function InvitationStatus({ sentAt, expiresAt }) {
  if (!sentAt) return <StatusBadge variant="warning">Email waiting to be sent</StatusBadge>;
  if (new Date(expiresAt) < new Date()) return <StatusBadge variant="danger">Expired</StatusBadge>;
  return <StatusBadge variant="info">Invited, valid until {formatDate(expiresAt)}</StatusBadge>;
}

/** Owners, admins and teachers of an institute, and who was invited. For its owner and admins. */
export default function StaffPanel({ institute }) {
  const { data, isPending, isError, error, isFetching, refetch } = useInstituteStaff(institute.id);
  const { isBusy, save, attempt } = useInstituteActions();
  /** `{ type, person }`: "invite", "role", "remove" or "withdraw". */
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const roleField = {
    name: "role",
    label: "Role",
    options: getStaffRoleOptions(institute.isOwner),
    hint: institute.isOwner
      ? "Teachers write and grade. Admins also manage people and classes. Owners can do everything here."
      : "Only the institute's owner can add admins and owners.",
  };

  if (isError) {
    return <ErrorState title="Could not load the staff" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />;
  }
  if (isPending) return <CardListSkeleton count={3} />;

  return (
    <>
      <DashboardSectionCard
        title="Staff"
        icon={FaUserTie}
        actions={
          <Button type="button" onClick={() => setDialog({ type: "invite" })}>
            <FaUserPlus aria-hidden="true" />
            Invite someone
          </Button>
        }
        bodyClassName="divide-y divide-border"
      >
        {data.staff.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground sm:p-6">Nobody has joined yet. The first owner gets in with the invitation below.</p>
        )}
        {data.staff.map((person) => (
          <PersonRow
            key={person.id}
            name={person.name}
            detail={person.email}
            note={`${person.assessmentCount} ${person.assessmentCount === 1 ? "assessment" : "assessments"}, joined ${formatDate(person.joinedAt)}`}
            badge={<StatusBadge>{INSTITUTE_ROLE_LABELS[person.role]}</StatusBadge>}
          >
            {person.canChange && (
              <>
                {institute.isOwner && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => setDialog({ type: "role", person })} aria-label={`Change role of ${person.name}`}>
                    Change role
                  </Button>
                )}
                <Button type="button" size="sm" variant="danger" onClick={() => setDialog({ type: "remove", person })} aria-label={`Remove ${person.name}`}>
                  Remove
                </Button>
              </>
            )}
          </PersonRow>
        ))}
      </DashboardSectionCard>

      {data.invitations.length > 0 && (
        <DashboardSectionCard title="Invited" subtitle="They have not joined yet" icon={FaEnvelope} bodyClassName="divide-y divide-border">
          {data.invitations.map((person) => (
            <PersonRow
              key={person.id}
              name={person.name}
              detail={person.email}
              note={INSTITUTE_ROLE_LABELS[person.role]}
              badge={<InvitationStatus {...person} />}
            >
              {person.canChange && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={isBusy}
                    onClick={() => attempt(resendInvitationApi(institute.id, person.id), describeSending)}
                    aria-label={`Send ${person.name} a new link`}
                  >
                    Send again
                  </Button>
                  <Button type="button" size="sm" variant="danger" onClick={() => setDialog({ type: "withdraw", person })} aria-label={`Withdraw the invitation of ${person.name}`}>
                    Withdraw
                  </Button>
                </>
              )}
            </PersonRow>
          ))}
        </DashboardSectionCard>
      )}

      {dialog?.type === "invite" && (
        <FormDialog
          title="Invite someone"
          fields={[
            { name: "name", label: "Full name", dir: "auto", autoFocus: true },
            {
              name: "email",
              label: "Email address",
              type: "email",
              hint: "They join with a link sent to this address. Nobody else sees the link.",
            },
            roleField,
          ]}
          schema={inviteStaffSchema}
          initialValues={{ name: "", email: "", role: "teacher" }}
          submitLabel="Send invitation"
          onSubmit={async (person) => {
            await save(inviteStaffApi(institute.id, person), describeSending);
            close();
          }}
          onClose={close}
        />
      )}
      {dialog?.type === "role" && (
        <FormDialog
          title="Change role"
          subtitle={dialog.person.name}
          fields={[roleField]}
          schema={z.object({ role: inviteStaffSchema.shape.role })}
          initialValues={{ role: dialog.person.role }}
          submitLabel="Save role"
          onSubmit={async ({ role }) => {
            await save(changeStaffRoleApi(institute.id, dialog.person.id, role), "Role changed.");
            close();
          }}
          onClose={close}
        />
      )}
      {dialog?.type === "remove" && (
        <RemoveStaffDialog
          person={dialog.person}
          colleagues={getSuccessors(data.staff, dialog.person.id, institute)}
          onRemove={async (successorId) => {
            await save(removeStaffApi(institute.id, dialog.person.id, successorId), `${dialog.person.name} left the institute.`);
            close();
          }}
          onClose={close}
        />
      )}
      <Modal
        isOpen={dialog?.type === "withdraw"}
        onClose={close}
        onConfirm={() => attempt(cancelInvitationApi(institute.id, dialog.person.id), "Invitation withdrawn.")}
        loading={isBusy}
        type="warning"
        title="Withdraw this invitation?"
        message={`The link sent to ${dialog?.person?.email} stops working.`}
        confirmText="Withdraw"
      />
    </>
  );
}
