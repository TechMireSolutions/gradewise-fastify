"use client";
import { cn } from "@/lib/cn.js";

import { page } from "@/lib/ui.js";
import useStudentAssessmentStore from "@/features/student-assessment/store.js";
import useHydrated from "@/hooks/useHydrated";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { isRTLLanguage } from "@/utils/translations.js";

export default function ExamLayout({ children }) {
  const { language } = useStudentAssessmentStore();
  const hydrated = useHydrated();

  if (!hydrated) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background">
        <LoadingSpinner size="lg" type="spinner" color="blue" />
      </div>
    );
  }

  const isRTL = isRTLLanguage(language);

  return (
    <div className={cn(page, "min-h-dvh")} dir={isRTL ? "rtl" : "ltr"}>
      {children}
    </div>
  );
}
