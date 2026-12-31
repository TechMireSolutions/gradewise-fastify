"use client";

import { cn } from "@/lib/cn.js";
import { card, cardHeader, page, pageInnerNarrow } from "@/lib/ui.js";
import { useRouter } from "next/navigation";
import { Label, NoticeModal, Select } from "@/components/ui/index.js";
import UnenrollStudentModal from "@/components/assessments/UnenrollStudentModal.jsx";
import StudentPicker from "@/components/enrollment/StudentPicker.jsx";
import useStudentPicker from "@/components/enrollment/hooks/useStudentPicker.js";
import { TabList, TabPanel } from "@/components/ui/Tabs.jsx";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import WelcomeBanner from "@/components/layout/WelcomeBanner.jsx";
import { FaUserPlus, FaUserGraduate } from "react-icons/fa";
import useAddStudent from "./hooks/useAddStudent.js";
import RegisterStudentForm from "./components/RegisterStudentForm.jsx";
import StudentListCard from "./components/StudentListCard.jsx";

const MODES = [
  {
    value: "register",
    label: "Register New Student",
    icon: FaUserPlus,
  },
  {
    value: "enroll",
    label: "Enroll Into Assessment",
    icon: FaUserGraduate,
  },
];

/** Its own component, so that choosing another assessment starts with no ticks. */
function AssessmentStudentPicker({ assessmentId, onEnrollmentChange }) {
  return <StudentPicker picker={useStudentPicker({ assessmentId, onEnrollmentChange })} />;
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

  return (
      <div className={page}>
        <AmbientBackground />

        <MainLandmark className={pageInnerNarrow}>
          {/* Page header */}
          <div className="mb-6">
            <WelcomeBanner
              eyebrow="Student Management"
              title={mode === "register" ? "Add New Student" : "Enroll Students"}
              description="Register a new student account or enroll existing students in an assessment."
              icon={FaUserPlus}
            />
          </div>

          {/* Mode Switcher Tabs */}
          <TabList id="students" label="What to do" tabs={MODES} value={mode} onChange={setMode} className="mb-6" />

          <TabPanel id="students" value={mode}>
            {mode === "register" ? (
              <>
                <div className={cn(card, "shadow-2xl overflow-hidden")}>
                  <div className={cardHeader}>
                    <h2 className="text-xl font-bold text-foreground">Register Student</h2>
                  </div>
                  <div className="p-6 sm:p-8">
                    <RegisterStudentForm {...registration} onCancel={() => router.back()} />
                  </div>
                </div>
                <StudentListCard
                  title="Registered Students"
                  countLabel="Registered"
                  students={registeredStudents}
                  dateKey="createdAt"
                  error={registeredError}
                  onRetry={retryRegistered}
                  message={
                    registeredLoading
                      ? "Loading registered students..."
                      : registeredStudents.length === 0 && "No registered students yet."
                  }
                />
              </>
            ) : (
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
