"use client";

import dynamic from "next/dynamic";
import { ADMIN_ROLES } from "@/config/roles.js";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const AdminDashboard = dynamic(() => import("@/views/Admin/AdminDashboard"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole={ADMIN_ROLES}>
      <AdminDashboard />
    </ProtectedRoute>
  );
}
