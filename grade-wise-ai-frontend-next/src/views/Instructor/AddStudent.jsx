"use client";

import { cn } from "@/lib/cn.js";
import { card, cardHeader, focusRing, page } from "@/lib/ui.js";
import { useRouter } from "next/navigation";
import { Modal, Select, StatusBadge } from "@/components/ui/index.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import WelcomeBanner from "@/components/layout/WelcomeBanner.jsx";
import {
  FaEnvelope,
  FaTrash,
  FaUser,
  FaUserPlus,
  FaUserGraduate,
  FaUsers,
} from "react-icons/fa";
import useAddStudent from "./hooks/useAddStudent.js";
import { formatDate } from "@/utils/formatDate.js";
import RegisterStudentForm from "./components/RegisterStudentForm.jsx";
import EnrollStudentForm from "./components/EnrollStudentForm.jsx";

function AddStudent({ assessmentId, onStudentAdded, compact = false }) {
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
    formData,
    errors,
    isLoading,
    enrollLoading,
    assessments,
    handleChange,
    handleRegister,
    handleEnroll,
    handleUnenroll,
    modal,
    closeModal,
  } = useAddStudent({ assessmentId, onStudentAdded });

  const formContent =
    mode === "register" ? (
      <RegisterStudentForm
        formData={formData}
        errors={errors}
        onChange={handleChange}
        onSubmit={handleRegister}
        isLoading={isLoading}
        compact={compact}
        onCancel={() => router.back()}
      />
    ) : (
      <EnrollStudentForm
        formData={formData}
        errors={errors}
        onChange={handleChange}
        onSubmit={handleEnroll}
        isLoading={enrollLoading}
        compact={compact}
        assessmentId={assessmentId}
        selectedAssessmentId={selectedAssessmentId}
        onSelectAssessment={setSelectedAssessmentId}
        assessments={assessments}
        registeredStudents={registeredStudents}
        enrolledStudents={enrolledStudents}
        onCancel={() => router.back()}
      />
    );

  // Standalone page layout
  if (!compact) {
    return (
      <div className={page}>
        <AmbientBackground />

        <MainLandmark className="relative max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {/* Page header */}
          <div className="mb-6">
            <WelcomeBanner
              eyebrow="Student Management"
              title={mode === "register" ? "Add New Student" : "Enroll Existing Student"}
              description="Register a new student account or enroll an existing student into an assessment."
              icon={FaUserPlus}
            />
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-6" role="tablist" aria-label="Student management mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => setMode("register")}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition duration-200 cursor-pointer min-h-11",
                focusRing,
                mode === "register"
                  ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20"
                  : "bg-btn-secondary text-secondary-foreground hover:text-foreground hover:bg-surface-elevated border border-border"
              )}
            >
              <FaUserPlus className="text-sm" aria-hidden="true" />
              <span>Register New Student</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "enroll"}
              onClick={() => setMode("enroll")}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition duration-200 cursor-pointer min-h-11",
                focusRing,
                mode === "enroll"
                  ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20"
                  : "bg-btn-secondary text-secondary-foreground hover:text-foreground hover:bg-surface-elevated border border-border"
              )}
            >
              <FaUserGraduate className="text-sm" aria-hidden="true" />
              <span>Enroll Into Assessment</span>
            </button>
          </div>

          {/* Card */}
          <div className={cn(card, "shadow-2xl overflow-hidden")}>
            <div className={cardHeader}>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-foreground">
                  {mode === "register" ? "Register Student" : "Enroll Existing Student"}
                </h2>
                <StatusBadge variant={mode === "register" ? "info" : "success"}>
                  {mode === "register" ? (
                    <>
                      <FaUser className="text-xs" aria-hidden="true" />
                      <span>New Student</span>
                    </>
                  ) : (
                    <>
                      <FaUserGraduate className="text-xs" aria-hidden="true" />
                      <span>Existing Student</span>
                    </>
                  )}
                </StatusBadge>
              </div>
            </div>

            <div className="p-6 sm:p-8">{formContent}</div>
          </div>

          {/* Registered Students List (Register tab) or Enrolled Students List (Enroll tab) */}
          {mode === "register" ? (
            <div className={cn(card, "shadow-2xl overflow-hidden mt-6")}>
              <div className={cardHeader}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <FaUsers className="text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-foreground">Registered Students</h2>
                  </div>
                  <StatusBadge variant="info">
                    <span>{registeredStudents.length} Registered</span>
                  </StatusBadge>
                </div>
              </div>

              <div className="p-6">
                {registeredLoading ? (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    Loading registered students...
                  </p>
                ) : registeredStudents.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    No registered students yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border bg-input/50">
                    {registeredStudents.filter(Boolean).map((student, idx) => (
                      <div
                        key={student.id ?? idx}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 font-semibold text-sm">
                            {(student?.name || "S").charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">
                              {student?.name || "Student"}
                            </p>
                            <p className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                              <FaEnvelope className="shrink-0 text-[10px]" aria-hidden="true" />
                              <span className="truncate">{student?.email || ""}</span>
                            </p>
                          </div>
                        </div>

                        {student?.createdAt && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatDate(student.createdAt)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className={cn(card, "shadow-2xl overflow-hidden mt-6")}>
            <div className={cardHeader}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FaUsers className="text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-foreground">Enrolled Students</h2>
                </div>
                <StatusBadge variant="info">
                  <span>{enrolledStudents.length} Enrolled</span>
                </StatusBadge>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {assessments.length > 0 && (
                <div>
                  <label
                    htmlFor="enrolled-assessment-filter"
                    className="block text-xs font-medium text-muted-foreground mb-1.5"
                  >
                    Viewing enrolled students for
                  </label>
                  <Select
                    id="enrolled-assessment-filter"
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

              {!activeAssessmentId ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  Create an assessment first to view enrolled students.
                </p>
              ) : studentsLoading ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  Loading enrolled students...
                </p>
              ) : enrolledStudents.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No students enrolled in this assessment yet.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border bg-input/50">
                  {enrolledStudents.filter(Boolean).map((student, idx) => (
                    <div
                      key={student.id ?? idx}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 font-semibold text-sm">
                          {(student?.name || "S").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {student?.name || "Student"}
                          </p>
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                            <FaEnvelope className="shrink-0 text-[10px]" aria-hidden="true" />
                            <span className="truncate">{student?.email || ""}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-3">
                        {student?.enrolledAt && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatDate(student.enrolledAt)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleUnenroll(student.id)}
                          title="Remove from assessment"
                          aria-label={`Remove ${student?.name || "student"}`}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 min-h-11 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-500/20 transition cursor-pointer",
                            focusRing
                          )}
                        >
                          <FaTrash className="text-[10px]" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          )}
        </MainLandmark>

        <Modal
          isOpen={modal.isOpen}
          onClose={closeModal}
          type={modal.type}
          title={modal.title}
        >
          {modal.message}
        </Modal>
      </div>
    );
  }

  // Compact mode (modal embed)
  return (
    <>
      {assessmentId && (
        <div className="mb-4 -mt-2">
          <button
            type="button"
            onClick={() => setMode((m) => (m === "enroll" ? "register" : "enroll"))}
            className={cn(
              "min-h-11 py-2 px-1 -ms-1 rounded-lg inline-flex items-center text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 font-medium text-sm transition-colors duration-150 cursor-pointer",
              focusRing
            )}
          >
            {mode === "enroll"
              ? "→ Register new student instead"
              : "→ Enroll existing student instead"}
          </button>
        </div>
      )}
      {formContent}
      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        type={modal.type}
        title={modal.title}
      >
        {modal.message}
      </Modal>
    </>
  );
}

export default AddStudent;
