"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const InstituteList = dynamic(() => import("@/views/Instructor/Institutes/InstituteList"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="instructor">
      <InstituteList />
    </ProtectedRoute>
  );
}
