"use client";

import Link from "next/link";
import { FaArrowLeft } from "react-icons/fa";
import { btn, page, pageInner } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import ExamList from "./components/ExamList.jsx";

export default function PrivateExams() {
  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Instructor Portal"
          title="Exams with several subjects"
          description="Put your own assessments together, so that students get one total for all of them."
        >
          <Link href="/instructor/assessments" className={btn.secondary}>
            <FaArrowLeft aria-hidden="true" />
            Assessments
          </Link>
        </PageHeader>
        <ExamList emptyText="An exam puts several of your assessments together and gives each student one result. Exams of an institute are on its own page." />
      </MainLandmark>
    </div>
  );
}
