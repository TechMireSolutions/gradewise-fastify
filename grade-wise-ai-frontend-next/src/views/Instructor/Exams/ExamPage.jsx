"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { FaArrowLeft, FaChartBar, FaClipboardList, FaEdit, FaTrash, FaUserGraduate } from "react-icons/fa";
import { btn, page, pageInner } from "@/lib/ui.js";
import { deleteExamApi, updateExamApi } from "@/features/exams/api.js";
import useExamActions from "@/hooks/useExamActions.js";
import { useExam, useExamResults } from "@/hooks/useExams.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button, ErrorState, FormDialog, Modal, PageLoader, StatusBadge } from "@/components/ui/index.js";
import { TabList, TabPanel } from "@/components/ui/Tabs.jsx";
import { examSchema } from "@/schemas/examSchemas.js";
import { getReleaseBadge, getReleaseWarning } from "@/utils/exams.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import ExamResultsPanel from "./components/ExamResultsPanel.jsx";
import ExamStudentsPanel from "./components/ExamStudentsPanel.jsx";
import ExamSubjectsPanel from "./components/ExamSubjectsPanel.jsx";
import { EXAM_FIELDS } from "./components/examForm.js";

const TABS = [
  { value: "subjects", label: "Subjects", icon: FaClipboardList },
  { value: "students", label: "Students", icon: FaUserGraduate },
  { value: "results", label: "Results", icon: FaChartBar },
];

const getListPath = (exam) => (exam?.instituteId ? `/instructor/institutes/${exam.instituteId}?tab=exams` : "/instructor/exams");

/** One exam: its subjects, who takes them, and the results of everyone. */
export default function ExamPage() {
  const { id } = useParams();
  const router = useRouter();
  const { data: exam, isError, error, isFetching, refetch } = useExam(id);
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(() => TABS.find(({ value }) => value === searchParams.get("tab"))?.value ?? "subjects");
  /** "edit", "release", "hide" or "delete". */
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const { isBusy, save, attempt } = useExamActions();
  const { data: results } = useExamResults(id, { enabled: dialog === "release" });

  if (!exam && !isError) return <PageLoader message="Loading exam..." />;
  if (!exam) {
    return (
      <div className={page}>
        <MainLandmark className={pageInner}>
          <PageHeader title="Exam" />
          <ErrorState title="Could not load this exam" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />
        </MainLandmark>
      </div>
    );
  }

  const badge = getReleaseBadge(exam);
  const canRelease = exam.canManage && exam.releaseMode === "manual";
  const warning = getReleaseWarning(results);

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader
          eyebrow="Exam"
          title={<bdi>{exam.title}</bdi>}
          badge={<StatusBadge variant={badge.variant}>{badge.label}</StatusBadge>}
          description={exam.canManage ? undefined : "You can see this exam, but not change it."}
        >
          <Link href={getListPath(exam)} className={btn.secondary}>
            <FaArrowLeft aria-hidden="true" />
            Exams
          </Link>
          {exam.canManage && (
            <>
              <Button type="button" variant="secondary" onClick={() => setDialog("edit")}>
                <FaEdit aria-hidden="true" />
                Edit
              </Button>
              <Button type="button" variant="danger" onClick={() => setDialog("delete")}>
                <FaTrash aria-hidden="true" />
                Delete
              </Button>
            </>
          )}
          {canRelease && (
            <Button type="button" variant={exam.isReleased ? "secondary" : "primary"} onClick={() => setDialog(exam.isReleased ? "hide" : "release")}>
              {exam.isReleased ? "Hide results again" : "Release results"}
            </Button>
          )}
        </PageHeader>

        <TabList id="exam" label="Parts of the exam" tabs={TABS} value={tab} onChange={setTab} className="mb-6" />
        <TabPanel id="exam" value={tab}>
          {tab === "subjects" && <ExamSubjectsPanel exam={exam} />}
          {tab === "students" && <ExamStudentsPanel exam={exam} />}
          {tab === "results" && <ExamResultsPanel exam={exam} />}
        </TabPanel>
      </MainLandmark>

      {dialog === "edit" && (
        <FormDialog
          title="Edit exam"
          fields={EXAM_FIELDS}
          schema={examSchema}
          initialValues={{ title: exam.title, releaseMode: exam.releaseMode }}
          submitLabel="Save"
          onSubmit={async (values) => {
            await save(updateExamApi(exam.id, values), "Exam saved.");
            close();
          }}
          onClose={close}
        />
      )}
      <Modal
        isOpen={dialog === "release"}
        onClose={close}
        onConfirm={() => attempt(updateExamApi(exam.id, { isReleased: true }), "Results released.")}
        loading={isBusy}
        type={warning ? "warning" : "info"}
        title="Release the results?"
        confirmText="Release results"
      >
        {warning && <p className="mb-2 font-medium">{warning}</p>}
        <p>Students see their marks and answers in every subject, their total, the class average and their own rank.</p>
      </Modal>
      <Modal
        isOpen={dialog === "hide"}
        onClose={close}
        onConfirm={() => attempt(updateExamApi(exam.id, { isReleased: false }), "Results hidden.")}
        loading={isBusy}
        type="warning"
        title="Hide the results again?"
        message="Students can no longer open them. Some may have seen or downloaded their results already."
        confirmText="Hide results"
      />
      <Modal
        isOpen={dialog === "delete"}
        onClose={close}
        onConfirm={() =>
          attempt(
            deleteExamApi(exam.id).then((reply) => {
              router.replace(getListPath(exam));
              return reply;
            }),
            "Exam deleted."
          )
        }
        loading={isBusy}
        type="warning"
        title="Delete this exam?"
        message="Subjects that are not written yet are deleted. Written ones stay as single assessments, with the results students already have. The total result is lost."
        confirmText="Delete exam"
      />
    </div>
  );
}
