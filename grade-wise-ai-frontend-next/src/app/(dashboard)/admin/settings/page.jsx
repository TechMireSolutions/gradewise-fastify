"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const AdminSettings = dynamic(() => import("@/views/Admin/AdminSettings"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="super_admin">
      <AdminSettings />
    </ProtectedRoute>
  );
}
