import { IconField, Label, Select } from "@/components/ui/index.js";
import { FaEnvelope } from "react-icons/fa";
import StudentFormActions from "./StudentFormActions.jsx";

export default function EnrollStudentForm({
  formData,
  errors = {},
  onChange,
  onSubmit,
  isLoading = false,
  compact = false,
  assessmentId = null,
  selectedAssessmentId = "",
  onSelectAssessment,
  assessments = [],
  registeredStudents = [],
  enrolledStudents = [],
  onCancel,
}) {
  const enrolledEmailSet = new Set(
    enrolledStudents
      .filter(Boolean)
      .map((s) => (s?.email || "").toLowerCase())
      .filter(Boolean)
  );
  return (
    <form onSubmit={onSubmit} className={compact ? "space-y-4" : "space-y-5"} noValidate>
      {/* Target Assessment (when in standalone mode) */}
      {!assessmentId && (
        <div>
          <Label htmlFor="enroll-assessment">Target Assessment</Label>
          <Select
            id="enroll-assessment"
            value={selectedAssessmentId}
            onChange={(e) => onSelectAssessment(e.target.value)}
            required
          >
            <option value="">-- Choose an assessment to enroll into --</option>
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} {a.is_executed ? "(Executed)" : "(Draft)"}
              </option>
            ))}
          </Select>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Select which assessment this student will be enrolled in.
          </p>
        </div>
      )}

      {/* Select from Registered Students + Email Input */}
      <div className="space-y-3">
        {registeredStudents.length > 0 && (
          <div>
            <Label htmlFor="enroll-student-select">Select Registered Student</Label>
            <Select
              id="enroll-student-select"
              value={
                registeredStudents.some(
                  (s) => s.email?.toLowerCase() === (formData.email || "").toLowerCase()
                )
                  ? formData.email
                  : ""
              }
              onChange={(e) =>
                onChange({ target: { name: "email", value: e.target.value } })
              }
            >
              <option value="">-- Choose a registered student --</option>
              {registeredStudents.filter(Boolean).map((student) => {
                const alreadyEnrolled = enrolledEmailSet.has(
                  (student?.email || "").toLowerCase()
                );
                return (
                  <option
                    key={student.id}
                    value={student.email}
                    disabled={alreadyEnrolled}
                  >
                    {student?.name || "Student"} ({student?.email || ""})
                    {alreadyEnrolled ? " — Already Enrolled" : ""}
                  </option>
                );
              })}
            </Select>
          </div>
        )}

        <IconField
          id="enroll-email"
          name="email"
          type="email"
          label="Student Email Address"
          icon={FaEnvelope}
          value={formData.email}
          onChange={onChange}
          error={errors.email}
          placeholder="student@example.com"
          required
        />
      </div>

      <StudentFormActions
        onCancel={compact ? undefined : onCancel}
        loading={isLoading}
        loadingText="Enrolling..."
      >
        Enroll Student
      </StudentFormActions>
    </form>
  );
}
