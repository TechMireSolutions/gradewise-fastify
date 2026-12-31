"use client";

import { cn } from "@/lib/cn.js";
import { btn, card, cardHeader, gradient, page, pageInner } from "@/lib/ui.js";
import Link from "next/link";
import { useParams } from "next/navigation";
import UnenrollStudentModal from "@/components/assessments/UnenrollStudentModal.jsx";
import AddStudent from "@/views/Instructor/AddStudent.jsx";
import { FaUserGraduate, FaUsers, FaArrowLeft } from "react-icons/fa";
import PageHeader from "@/components/layout/PageHeader.jsx";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useEnrollStudents from "./hooks/useEnrollStudents.js";
import EnrolledRosterTable from "./components/EnrolledRosterTable.jsx";
import NoticeModal from "@/components/ui/NoticeModal.jsx";

export default function EnrollStudents() {
  const params = useParams();
  const assessmentId = params?.id;

  const {
    enrolledStudents,
    filteredStudents,
    loading,
    searchTerm,
    setSearchTerm,
    unenroll,
    loadError,
    fetchStudents,
    modal,
    closeModal,
  } = useEnrollStudents(assessmentId);

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Enroll Students"
          description="Register new students, or enroll existing ones in this assessment."
          icon={FaUsers}
        >
          <Link
            href="/instructor/assessments"
            className={btn.secondary}
          >
            <FaArrowLeft className="text-xs" aria-hidden="true" />
            <span>Back to Assessments</span>
          </Link>
        </PageHeader>

        {/* 2-Column Responsive Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Add Student Form */}
          <div className={cn(card, "shadow-xl h-fit overflow-hidden")}>
            <div className={cardHeader}>
              <div className="flex items-center gap-3">
                <div className={cn("p-2 rounded-xl shadow-md shadow-emerald-500/25", gradient.emerald)}>
                  <FaUserGraduate className="text-white text-sm" aria-hidden="true" />
                </div>
                <h2 className="text-xl font-bold text-foreground text-balance">Enroll Student</h2>
              </div>
            </div>
            <div className="p-6">
              <AddStudent compact assessmentId={assessmentId} onStudentAdded={fetchStudents} />
            </div>
          </div>

          {/* Right: Enrolled Students Roster */}
          <EnrolledRosterTable
            students={filteredStudents}
            totalCount={enrolledStudents?.length || 0}
            loading={loading}
            error={loadError}
            onRetry={fetchStudents}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            onRequestUnenroll={unenroll.request}
          />
        </div>
      </MainLandmark>

      <UnenrollStudentModal unenroll={unenroll} />

      {/* General Feedback Modal */}
      <NoticeModal modal={modal} onClose={closeModal} />
    </div>
  );
}
