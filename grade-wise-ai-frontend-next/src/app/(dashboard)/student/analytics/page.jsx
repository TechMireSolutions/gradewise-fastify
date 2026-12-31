import { Suspense } from "react";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import PageLoader from "@/components/ui/PageLoader";
import StudentAnalytics from "@/views/Student/StudentAnalytics";

export default function Page() {
  return (
    <ProtectedRoute requiredRole="student">
      <Suspense fallback={<PageLoader />}>
        <StudentAnalytics />
      </Suspense>
    </ProtectedRoute>
  );
}
