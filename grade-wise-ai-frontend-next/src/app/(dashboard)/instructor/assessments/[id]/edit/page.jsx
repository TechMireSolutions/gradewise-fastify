"use client";

import dynamic from "next/dynamic";
import ExamDefaults from "@/components/assessments/ExamDefaults.jsx";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const EditAssessment = dynamic(() => import("@/views/Instructor/AssessmentManagement/EditAssessment"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="instructor">
      <ExamDefaults>
        <EditAssessment />
      </ExamDefaults>
    </ProtectedRoute>
  );
}
