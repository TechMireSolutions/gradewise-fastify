"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const AdminInstitutes = dynamic(() => import("@/views/Admin/AdminInstitutes"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="admin">
      <AdminInstitutes />
    </ProtectedRoute>
  );
}
