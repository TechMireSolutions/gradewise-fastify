"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FaCog, FaKey } from "react-icons/fa";
import {
  deleteInstituteKeyApi,
  saveInstituteKeyApi,
  testInstituteKeyApi,
  updateInstituteApi,
} from "@/features/institutes/api.js";
import useInstituteActions from "@/hooks/useInstituteActions.js";
import { INSTITUTES_KEY } from "@/hooks/useInstitutes.js";
import GeminiKeyForm from "@/components/assessments/GeminiKeyForm.jsx";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { Button, FormFieldError, Input, Label, StatusBadge } from "@/components/ui/index.js";
import { createInstituteSchema } from "@/schemas/instituteSchemas.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import SettingChoice from "./SettingChoice.jsx";

const SWITCHES = [
  {
    name: "teacherStudentAccess",
    legend: "Which students does a teacher see?",
    options: [
      { value: "institute", label: "All students of the institute" },
      { value: "classes", label: "Only students of their own classes" },
    ],
  },
  {
    name: "teachersCanCreate",
    legend: "May teachers create assessments for the institute?",
    options: [
      { value: true, label: "Yes, their own class tests" },
      { value: false, label: "No, only owners and admins create them" },
    ],
  },
  {
    name: "teachersCanChangeMarks",
    legend: "May teachers change the marks of an answer?",
    hint: "This is for correcting the AI, in their own assessments and in their subjects of shared exams. Every change is recorded.",
    options: [
      { value: true, label: "Yes" },
      { value: false, label: "No, only owners and admins change marks" },
    ],
  },
  {
    name: "adminAssessmentAccess",
    legend: "What may admins do with teachers' assessments?",
    isForOwner: true,
    options: [
      { value: "edit", label: "See and change them" },
      { value: "view", label: "Only see them and their results" },
    ],
  },
  {
    name: "allowsPrivateUse",
    legend: "May teachers find your students for their own private assessments?",
    hint: "A teacher who knows a student's exact email address can always invite that student privately.",
    options: [
      { value: false, label: "No" },
      { value: true, label: "Yes, the students they see here" },
    ],
  },
  {
    name: "endsAtClose",
    legend: "What happens to a running exam at its closing time?",
    hint: "This applies to every assessment of the institute that has a closing time.",
    options: [
      { value: true, label: "It ends for everyone" },
      { value: false, label: "Whoever has started keeps the full time" },
    ],
  },
];

/** The edits that differ from `values`. */
const without = (edits, values) =>
  Object.fromEntries(Object.entries(edits).filter(([name, value]) => value !== values[name]));

function KeyCard({ institute }) {
  const queryClient = useQueryClient();
  const hasKey = institute.aiKey.hasGeminiApiKey;
  return (
    <DashboardSectionCard title="AI key" icon={FaKey} bodyClassName="space-y-4 p-4 sm:p-6">
      <StatusBadge variant={hasKey ? "success" : "warning"}>{hasKey ? "Key saved" : "No key saved"}</StatusBadge>
      <p className="max-w-prose text-sm text-secondary-foreground text-pretty">
        This key writes and grades every exam of the institute, and Google bills the institute for it. The platform never pays
        instead: without a working key, no exam can start.
      </p>
      {institute.isOwner ? (
        <GeminiKeyForm
          id="institute-gemini-api-key"
          hasKey={hasKey}
          requests={{
            save: (key) => saveInstituteKeyApi(institute.id, key),
            remove: () => deleteInstituteKeyApi(institute.id),
            test: () => testInstituteKeyApi(institute.id),
          }}
          onChanged={() => queryClient.invalidateQueries({ queryKey: [INSTITUTES_KEY] })}
          removeMessage="No exam of this institute can be written or started until another key is saved."
        />
      ) : (
        <p className="text-sm text-muted-foreground">Only the institute&apos;s owner can change the key.</p>
      )}
    </DashboardSectionCard>
  );
}

/** Name, switches and AI key of an institute, for its owner and admins. */
export default function SettingsPanel({ institute }) {
  const saved = { name: institute.name, ...institute.settings };
  /** Only what was changed here, so that a colleague's change to something else is never undone. */
  const [edits, setEdits] = useState({});
  const draft = { ...saved, ...edits };
  const [error, setError] = useState(null);
  const [nameError, setNameError] = useState(null);
  const { isBusy, save } = useInstituteActions();
  const changes = without(edits, saved);
  const isChanged = Object.keys(changes).length > 0;
  const change = (name, value) =>
    setEdits((current) => without({ ...current, [name]: value }, saved));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const name = createInstituteSchema.shape.name.safeParse(draft.name);
    setNameError(name.success ? null : name.error.issues[0].message);
    if (!name.success) return document.getElementById("institute-name").focus();
    setError(null);
    try {
      await save(updateInstituteApi(institute.id, changes), "Settings saved.");
      // Whatever was typed while saving stays.
      setEdits((current) => without(current, changes));
    } catch (err) {
      setError(getErrorMessage(err, "The settings could not be saved."));
    }
  };

  return (
    <>
      <DashboardSectionCard title="Institute settings" icon={FaCog} bodyClassName="p-4 sm:p-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          <div className="max-w-xl">
            <Label htmlFor="institute-name">Name</Label>
            <Input
              id="institute-name"
              hasIcon={false}
              dir="auto"
              value={draft.name}
              error={Boolean(nameError)}
              onChange={(event) => change("name", event.target.value)}
            />
            <FormFieldError id="institute-name-error" message={nameError} />
            <p className="mt-1.5 text-xs text-muted-foreground">The code {institute.code} stays the same for good.</p>
          </div>
          {SWITCHES.map(({ isForOwner, hint, ...field }) => {
            const isLocked = isForOwner && !institute.isOwner;
            return (
              <SettingChoice
                key={field.name}
                {...field}
                hint={isLocked ? "Only the institute's owner can change this." : hint}
                value={draft[field.name]}
                onChange={(value) => change(field.name, value)}
                disabled={isBusy || isLocked}
              />
            );
          })}
          <FormFieldError message={error} />
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <Button type="submit" loading={isBusy} disabled={!isChanged}>
              Save settings
            </Button>
            {isChanged && !isBusy && <p className="text-sm text-muted-foreground">You have changes that are not saved.</p>}
          </div>
        </form>
      </DashboardSectionCard>
      <KeyCard institute={institute} />
    </>
  );
}
