"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const AdminSystem = dynamic(() => import("@/views/Admin/AdminSystem"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="admin">
      <AdminSystem />
    </ProtectedRoute>
  );
}
