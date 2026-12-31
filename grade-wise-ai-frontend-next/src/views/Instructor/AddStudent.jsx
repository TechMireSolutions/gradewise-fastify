"use client";

import { cn } from "@/lib/cn.js";
import { card, cardHeader, page, pageInnerNarrow } from "@/lib/ui.js";
import { useRouter } from "next/navigation";
import { Label, NoticeModal, Select } from "@/components/ui/index.js";
import UnenrollStudentModal from "@/components/assessments/UnenrollStudentModal.jsx";
import StudentPicker from "@/components/enrollment/StudentPicker.jsx";
import useStudentPicker from "@/components/enrollment/hooks/useStudentPicker.js";
import StudentImport from "@/components/student-import/StudentImport.jsx";
import { TabList, TabPanel } from "@/components/ui/Tabs.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { FaFileImport, FaUserPlus, FaUserGraduate } from "react-icons/fa";
import useAddStudent from "./hooks/useAddStudent.js";
import RegisterStudentForm from "./components/RegisterStudentForm.jsx";
import RegisteredStudentsCard from "./components/RegisteredStudentsCard.jsx";
import StudentListCard from "./components/StudentListCard.jsx";

const MODES = [
  {
    value: "register",
    label: "Register New Student",
    icon: FaUserPlus,
  },
  {
    value: "import",
    label: "Import List",
    icon: FaFileImport,
  },
  {
    value: "enroll",
    label: "Enroll Into Assessment",
    icon: FaUserGraduate,
  },
];

const TITLES = { register: "Add New Student", import: "Import Students", enroll: "Enroll Students" };

/** Its own component, so that choosing another assessment starts with no ticks. */
function AssessmentStudentPicker(props) {
  return <StudentPicker picker={useStudentPicker(props)} />;
}

export default function AddStudent() {
  const router = useRouter();
  const {
    mode,
    setMode,
    selectedAssessmentId,
    setSelectedAssessmentId,
    activeAssessmentId,
    enrolledStudents,
    studentsLoading,
    registeredStudents,
    registeredLoading,
    registration,
    studentImport,
    importAssessmentId,
    setImportAssessmentId,
    assessments,
    unenroll,
    assessmentsError,
    retryAssessments,
    enrolledError,
    retryEnrolled,
    registeredError,
    retryRegistered,
    modal,
    closeModal,
  } = useAddStudent();

  // An institute's own page adds its students.
  const privateAssessments = assessments.filter((assessment) => !assessment.institute_id);

  return (
      <div className={page}>
        <MainLandmark className={pageInnerNarrow}>
          {/* Page header */}
          <div className="mb-6">
            <PageHeader
              eyebrow="Student Management"
              title={TITLES[mode]}
              description="Register one student or a whole list, or enroll existing students in an assessment."
            />
          </div>

          {/* Mode Switcher Tabs */}
          <TabList id="students" label="What to do" tabs={MODES} value={mode} onChange={setMode} className="mb-6" />

          <TabPanel id="students" value={mode}>
            {mode === "register" && (
              <div className={cn(card, "overflow-hidden")}>
                <div className={cardHeader}>
                  <h2 className="text-xl font-semibold text-foreground">Register Student</h2>
                </div>
                <div className="p-6 sm:p-8">
                  <RegisterStudentForm {...registration} onCancel={() => router.back()} />
                </div>
              </div>
            )}
            {mode === "import" && (
              <StudentImport studentImport={studentImport}>
                {privateAssessments.length > 0 && (
                  <div>
                    <Label htmlFor="import-assessment">Also enroll them in an assessment (optional)</Label>
                    <Select
                      id="import-assessment"
                      value={importAssessmentId}
                      onChange={(e) => setImportAssessmentId(e.target.value)}
                    >
                      <option value="">Register only</option>
                      {privateAssessments.map((a) => (
                        <option key={a.id} value={String(a.id)}>
                          {a.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </StudentImport>
            )}
            {mode !== "enroll" && (
              <RegisteredStudentsCard
                students={registeredStudents}
                isLoading={registeredLoading}
                error={registeredError}
                onReload={retryRegistered}
              />
            )}
            {mode === "enroll" && (
              <>
                {assessments.length > 0 && (
                  <div className={cn(card, "mb-6 p-4 sm:p-6")}>
                    <Label htmlFor="enroll-assessment">Assessment to enroll into</Label>
                    <Select
                      id="enroll-assessment"
                      value={selectedAssessmentId}
                      onChange={(e) => setSelectedAssessmentId(e.target.value)}
                    >
                      {assessments.map((a) => (
                        <option key={a.id} value={String(a.id)}>
                          {a.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
                {activeAssessmentId && (
                  <AssessmentStudentPicker
                    key={activeAssessmentId}
                    assessmentId={activeAssessmentId}
                    instituteId={assessments.find(({ id }) => id === activeAssessmentId)?.institute_id}
                    onEnrollmentChange={retryEnrolled}
                  />
                )}
                <StudentListCard
                  title="Enrolled Students"
                  countLabel="Enrolled"
                  students={enrolledStudents}
                  dateKey="enrolledAt"
                  onRemove={unenroll.request}
                  error={assessmentsError || enrolledError}
                  onRetry={assessmentsError ? retryAssessments : retryEnrolled}
                  message={
                    !activeAssessmentId
                      ? assessments.length > 0
                        ? "Choose an assessment to view its students."
                        : "Create an assessment first to view enrolled students."
                      : studentsLoading
                        ? "Loading enrolled students..."
                        : enrolledStudents.length === 0 && "No students enrolled in this assessment yet."
                  }
                />
              </>
            )}
          </TabPanel>
        </MainLandmark>

        <UnenrollStudentModal unenroll={unenroll} />
        <NoticeModal modal={modal} onClose={closeModal} />
      </div>
    );
}
