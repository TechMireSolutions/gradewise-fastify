import { FaMarker } from "react-icons/fa";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { updateInstituteApi } from "@/features/institutes/api.js";
import useInstituteActions from "@/hooks/useInstituteActions.js";
import MarkingSetList from "../../AssessmentManagement/components/MarkingSetList.jsx";
import SettingChoice from "./SettingChoice.jsx";

const CHOICES = [
  { value: true, label: "Yes, the sets are a starting point" },
  { value: false, label: "No, they must use the institute's sets" },
];

/** How the institute marks: its marking sets, and whether teachers may mark differently. */
export default function MarkingPanel({ institute }) {
  const { isBusy, attempt } = useInstituteActions();
  const mayChange = institute.settings.teachersCanChangeMarking !== false;
  return (
    <DashboardSectionCard title="Marking" icon={FaMarker} bodyClassName="space-y-8 p-4 sm:p-6">
      {institute.canManage ? (
        <SettingChoice
          name="teachersCanChangeMarking"
          legend="May teachers mark differently from the institute's sets?"
          hint="“No” applies to each question type that has a set below. Owners and admins may always differ. Earlier assessments keep their marking until someone changes it."
          options={CHOICES}
          value={mayChange}
          onChange={(value) => value !== mayChange && attempt(updateInstituteApi(institute.id, { teachersCanChangeMarking: value }), "Setting saved.")}
          disabled={isBusy}
        />
      ) : (
        <p className="max-w-prose text-sm text-secondary-foreground text-pretty">
          {mayChange
            ? "You can start from these sets in a question block, and change the marking there."
            : "For question types that have a set here, you choose one of these sets in the question block."}
        </p>
      )}
      <section aria-labelledby="marking-sets-title" className="space-y-4">
        <h3 id="marking-sets-title" className="text-sm font-medium text-foreground">
          Marking sets
        </h3>
        <MarkingSetList
          instituteId={institute.id}
          canManage={institute.canManage}
          emptyText={
            institute.canManage
              ? "No sets yet. A set holds the marks, the penalty and the marking rules for one question type, and teachers choose it in a question block. Make one for each language your exams are written in."
              : "Your institute has no marking sets yet, so you set the marking in each question block."
          }
        />
      </section>
    </DashboardSectionCard>
  );
}
