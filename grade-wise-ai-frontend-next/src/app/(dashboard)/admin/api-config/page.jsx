"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const AdminApiConfig = dynamic(() => import("@/views/Admin/AdminApiConfig"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="admin">
      <AdminApiConfig />
    </ProtectedRoute>
  );
}
