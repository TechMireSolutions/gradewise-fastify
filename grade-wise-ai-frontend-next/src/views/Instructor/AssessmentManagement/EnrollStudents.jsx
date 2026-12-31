"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { btn, card, cardHeader, page, pageInner } from "@/lib/ui.js";
import Link from "next/link";
import { useParams } from "next/navigation";
import UnenrollStudentModal from "@/components/assessments/UnenrollStudentModal.jsx";
import StudentPicker from "@/components/enrollment/StudentPicker.jsx";
import useStudentPicker from "@/components/enrollment/hooks/useStudentPicker.js";
import StudentImport from "@/components/student-import/StudentImport.jsx";
import useStudentImport from "@/components/student-import/hooks/useStudentImport.js";
import RegisterStudentForm from "@/views/Instructor/components/RegisterStudentForm.jsx";
import useRegisterStudent from "@/views/Instructor/hooks/useRegisterStudent.js";
import { FaArrowLeft, FaFileImport, FaUserGraduate, FaUserPlus, FaUsers } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useEnrollStudents from "./hooks/useEnrollStudents.js";
import EnrolledRosterTable from "./components/EnrolledRosterTable.jsx";
import NoticeModal from "@/components/ui/NoticeModal.jsx";
import { TabList, TabPanel } from "@/components/ui/Tabs.jsx";

export default function EnrollStudents() {
  const params = useParams();
  const assessmentId = params?.id;
  const [tab, setTab] = useState("choose");

  const {
    enrolledStudents,
    filteredStudents,
    loading,
    hasRoster,
    searchTerm,
    setSearchTerm,
    unenroll,
    loadError,
    fetchStudents,
    modal,
    showModal,
    closeModal,
  } = useEnrollStudents(assessmentId);
  // Kept here, above the tabs, so ticks survive a look at the enrolled students.
  const picker = useStudentPicker({ assessmentId, onEnrollmentChange: fetchStudents });
  const studentImport = useStudentImport({ assessmentId, onImported: fetchStudents });
  const registration = useRegisterStudent({
    assessmentId,
    showModal,
    onRegistered: fetchStudents,
    onEnrollFailed: (email) => {
      picker.changeFilters({ search: email });
      setTab("choose");
    },
  });

  const tabs = [
    { value: "choose", label: "Choose Students", icon: FaUserGraduate },
    { value: "register", label: "Register New Student", icon: FaUserPlus },
    { value: "import", label: "Import List", icon: FaFileImport },
    { value: "enrolled", label: hasRoster ? `Enrolled (${enrolledStudents.length})` : "Enrolled", icon: FaUsers },
  ];

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Enroll Students"
          description="Enroll registered students together, register a new one, or import a whole list."
          icon={FaUsers}
        >
          <Link href="/instructor/assessments" className={btn.secondary}>
            <FaArrowLeft className="text-xs" aria-hidden="true" />
            <span>Back to Assessments</span>
          </Link>
        </PageHeader>

        <TabList id="enroll" label="Ways to enroll" tabs={tabs} value={tab} onChange={setTab} className="mb-6" />

        <TabPanel id="enroll" value={tab}>
          {tab === "choose" && <StudentPicker picker={picker} />}

          {tab === "register" && (
            <div className={cn(card, "mx-auto max-w-2xl overflow-hidden shadow-xl")}>
              <div className={cardHeader}>
                <h2 className="text-xl font-bold text-foreground text-balance">Register New Student</h2>
                <p className="text-xs text-muted-foreground">The student is enrolled in this assessment straight away.</p>
              </div>
              <div className="p-6">
                <RegisterStudentForm {...registration} />
              </div>
            </div>
          )}

          {tab === "import" && <StudentImport studentImport={studentImport} />}

          {tab === "enrolled" && (
            <EnrolledRosterTable
              students={filteredStudents}
              totalCount={enrolledStudents.length}
              loading={loading}
              error={loadError}
              onRetry={fetchStudents}
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              onRequestUnenroll={unenroll.request}
            />
          )}
        </TabPanel>
      </MainLandmark>

      <UnenrollStudentModal unenroll={unenroll} />
      <NoticeModal modal={modal} onClose={closeModal} />
    </div>
  );
}
