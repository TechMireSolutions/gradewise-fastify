"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const TeacherAnalytics = dynamic(() => import("@/views/Instructor/Analytics/TeacherAnalytics"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="instructor">
      <TeacherAnalytics />
    </ProtectedRoute>
  );
}
