"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const PrivateExams = dynamic(() => import("@/views/Instructor/Exams/PrivateExams"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="instructor">
      <PrivateExams />
    </ProtectedRoute>
  );
}
