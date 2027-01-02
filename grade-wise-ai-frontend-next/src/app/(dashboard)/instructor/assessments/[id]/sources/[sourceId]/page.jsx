"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const SourceReview = dynamic(() => import("@/views/Instructor/AssessmentManagement/SourceReview"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="instructor">
      <SourceReview />
    </ProtectedRoute>
  );
}
