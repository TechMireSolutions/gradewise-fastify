"use client";

import dynamic from "next/dynamic";
import { STAFF_ROLES } from "@/config/roles.js";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const AssessmentList = dynamic(() => import("@/views/Instructor/AssessmentManagement/AssessmentList"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole={STAFF_ROLES}>
      <AssessmentList />
    </ProtectedRoute>
  );
}
