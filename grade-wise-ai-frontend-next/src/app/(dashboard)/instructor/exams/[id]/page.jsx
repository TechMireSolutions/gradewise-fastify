"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const ExamPage = dynamic(() => import("@/views/Instructor/Exams/ExamPage"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="instructor">
      <ExamPage />
    </ProtectedRoute>
  );
}
