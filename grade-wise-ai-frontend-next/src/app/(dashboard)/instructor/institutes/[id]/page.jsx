"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const InstitutePage = dynamic(() => import("@/views/Instructor/Institutes/InstitutePage"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="instructor">
      <InstitutePage />
    </ProtectedRoute>
  );
}
