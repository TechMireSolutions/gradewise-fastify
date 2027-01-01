"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const AdminActivity = dynamic(() => import("@/views/Admin/AdminActivity"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="admin">
      <AdminActivity />
    </ProtectedRoute>
  );
}
