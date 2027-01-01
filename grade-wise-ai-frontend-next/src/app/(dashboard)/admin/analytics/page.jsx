"use client";

import dynamic from "next/dynamic";

const ProtectedRoute = dynamic(() => import("@/components/auth/ProtectedRoute"), { ssr: false });
const AdminAnalytics = dynamic(() => import("@/views/Admin/AdminAnalytics"), { ssr: false });

export default function Page() {
  return (
    <ProtectedRoute requiredRole="admin">
      <AdminAnalytics />
    </ProtectedRoute>
  );
}
