"use client";

import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { FaChalkboardTeacher, FaChartLine, FaClipboardList, FaCog, FaLayerGroup, FaMarker, FaUserGraduate, FaUserTie } from "react-icons/fa";
import { useQueryClient } from "@tanstack/react-query";
import { INSTITUTES_KEY, useInstitute } from "@/hooks/useInstitutes.js";
import useStudentImport from "@/components/student-import/hooks/useStudentImport.js";
import { page, pageInner } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { ErrorState, PageLoader, StatusBadge } from "@/components/ui/index.js";
import { TabList, TabPanel } from "@/components/ui/Tabs.jsx";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { INSTITUTE_ROLE_LABELS } from "@/utils/institutes.js";
import InstituteKeyNotice from "./components/InstituteKeyNotice.jsx";
import AssessmentsPanel from "./components/AssessmentsPanel.jsx";
import ClassesPanel from "./components/ClassesPanel.jsx";
import ExamList from "../Exams/components/ExamList.jsx";
import MarkingPanel from "./components/MarkingPanel.jsx";
import SettingsPanel from "./components/SettingsPanel.jsx";
import AnalyticsPanel from "./components/AnalyticsPanel.jsx";
import StaffPanel from "./components/StaffPanel.jsx";
import StudentsPanel from "./components/StudentsPanel.jsx";

const TABS = [
  { value: "assessments", label: "Assessments", icon: FaClipboardList },
  { value: "exams", label: "Exams", icon: FaLayerGroup },
  { value: "analytics", label: "Analytics", icon: FaChartLine, isForManagers: true },
  { value: "classes", label: "Classes", icon: FaChalkboardTeacher },
  { value: "students", label: "Students", icon: FaUserGraduate },
  { value: "marking", label: "Marking", icon: FaMarker },
  { value: "staff", label: "Staff", icon: FaUserTie, isForManagers: true },
  { value: "settings", label: "Settings", icon: FaCog, isForManagers: true },
];

/** One institute. The open tab and the chosen class are in the address, so both can be linked to. */
export default function InstitutePage() {
  const { id } = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  // Kept here, above the tabs, so that a look at another tab loses neither the list nor the passwords.
  const studentImport = useStudentImport({
    instituteId: Number(id),
    onImported: () => queryClient.invalidateQueries({ queryKey: [INSTITUTES_KEY] }),
  });
  const { data: institute, isError, error, isFetching, refetch } = useInstitute(id);

  if (!institute && !isError) return <PageLoader message="Loading institute..." />;
  if (!institute) {
    return (
      <div className={page}>
        <MainLandmark className={pageInner}>
          <PageHeader title="Institute" />
          <ErrorState title="Could not load this institute" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />
        </MainLandmark>
      </div>
    );
  }

  const tabs = TABS.filter(({ isForManagers }) => institute.canManage || !isForManagers);
  const tab = tabs.find(({ value }) => value === searchParams.get("tab"))?.value ?? "assessments";
  const classId = searchParams.get("class") ?? "";
  const open = (nextTab, nextClassId = "") => {
    const query = new URLSearchParams({ tab: nextTab, ...(nextClassId && { class: nextClassId }) });
    router.replace(`${pathname}?${query}`, { scroll: false });
  };

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow={`Institute code: ${institute.code}`}
          title={<bdi>{institute.name}</bdi>}
          badge={<StatusBadge>{institute.role ? INSTITUTE_ROLE_LABELS[institute.role] : "Site admin"}</StatusBadge>}
        />
        <InstituteKeyNotice institute={institute} className="mb-6" />
        <TabList id="institute" label="Parts of the institute" tabs={tabs} value={tab} onChange={open} className="mb-6" />
        <TabPanel id="institute" value={tab}>
          {tab === "assessments" && <AssessmentsPanel institute={institute} />}
          {tab === "exams" && (
            <ExamList
              instituteId={institute.id}
              canCreate={institute.canCreateAssessments}
              emptyText={
                institute.canManage
                  ? "An exam holds several subjects, each written by its own teacher, and gives each student one result."
                  : "Here you put your own assessments for this institute together. Subjects you write for the institute's exams are under Assessments."
              }
            />
          )}
          {tab === "analytics" && <AnalyticsPanel institute={institute} />}
          {tab === "classes" && <ClassesPanel institute={institute} onOpenClass={(value) => open("students", String(value))} />}
          {tab === "students" && (
            <StudentsPanel
              institute={institute}
              classId={classId}
              onClassChange={(value) => open("students", value)}
              studentImport={studentImport}
            />
          )}
          {tab === "staff" && <StaffPanel institute={institute} />}
          {tab === "marking" && <MarkingPanel institute={institute} />}
          {tab === "settings" && <SettingsPanel institute={institute} />}
        </TabPanel>
      </MainLandmark>
    </div>
  );
}
