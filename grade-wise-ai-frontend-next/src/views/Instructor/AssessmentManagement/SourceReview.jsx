"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FaArrowLeft } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { btn, focusRing, page as pageStyle, pageInner, statusTone } from "@/lib/ui.js";
import { Button, EmptyState, PageLoader } from "@/components/ui/index.js";
import ErrorState from "@/components/ui/ErrorState.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { isBeingRead, useSourceActions, useSourceParts } from "@/hooks/useSources.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import SourcePart from "./components/SourcePart.jsx";
import { describeKind } from "./utils/sources.js";

const FILTERS = [
  { value: "all", label: "All", count: "all" },
  { value: "used", label: "Used", count: "used" },
  { value: "left_out", label: "Left out", count: "left_out" },
];

function Notices({ data }) {
  const { source, unread_pages: unreadPages, is_doubtful: isDoubtful } = data;
  const notes = [
    source.kind === "recording" &&
      "The AI wrote this down from a recording. Names, numbers, and recited Quran and Hadith can be wrong, so compare them with the original.",
    isDoubtful && "The AI found almost nothing here that looks like a lesson, so it left nothing out. Check whether this is the right source.",
    unreadPages.length > 0 &&
      `${unreadPages.length} ${unreadPages.length === 1 ? "page" : "pages"} could not be read and ${unreadPages.length === 1 ? "is" : "are"} missing here.`,
  ].filter(Boolean);
  return notes.map((note) => (
    <p key={note} className={cn("mb-4 rounded-lg border px-3.5 py-2.5 text-sm text-pretty", statusTone.warning)}>{note}</p>
  ));
}

/** The text of one source: what exams are written from, and what was left out. */
export default function SourceReview() {
  const { id, sourceId } = useParams();
  const [filter, setFilter] = useState("all");
  const [pageNumber, setPageNumber] = useState(1);
  const listRef = useRef(null);
  const { data, error, isLoading, isPlaceholderData, refetch } = useSourceParts(id, sourceId, { page: pageNumber, show: filter });
  const actions = useSourceActions(id);

  const show = (value, number = 1) => {
    setFilter(value);
    setPageNumber(number);
  };
  const turnTo = (number) => {
    setPageNumber(number);
    listRef.current?.focus();
  };
  const choose = async (partIds, use) => {
    await actions.chooseParts(sourceId, partIds, use);
    // In a filtered list the part is gone, and its button with it.
    if (filter !== "all") listRef.current?.focus();
  };

  if (isLoading) return <PageLoader message="Loading the text..." />;
  const back = (
    <Link href={`/instructor/assessments/${id}`} className={btn.secondary}>
      <FaArrowLeft aria-hidden="true" /> Back to the assessment
    </Link>
  );
  if (error && !data) {
    return (
      <div className={pageStyle}>
        <MainLandmark className={pageInner}>
          <PageHeader title="Source text">{back}</PageHeader>
          <ErrorState title="Could not load this source" message={getErrorMessage(error)} onRetry={refetch} />
        </MainLandmark>
      </div>
    );
  }

  const { source, parts, counts, page_count: pageCount } = data;
  // Leaving out the last part of a page can make the page itself disappear.
  const shownPage = Math.min(pageNumber, pageCount);
  if (shownPage !== pageNumber && !isPlaceholderData) setPageNumber(shownPage);
  const isBusy = actions.isBusy || isPlaceholderData;

  return (
    <div className={pageStyle}>
      <MainLandmark className={pageInner}>
        <PageHeader title={<bdi>{source.name ?? "Source text"}</bdi>} description={describeKind(source)}>{back}</PageHeader>
        {isBeingRead(source) ? (
          <EmptyState title="This source is being read" description="Its text appears here as soon as it is ready." />
        ) : (
          <>
            <Notices data={data} />
            <p className="mb-4 max-w-prose text-sm text-muted-foreground text-pretty">
              Exams are written only from the parts that are used. Leave out what students should not be asked about, or bring back what was left out by mistake.
            </p>
            <div role="group" aria-label="Which parts to show" className="mb-4 flex flex-wrap gap-2">
              {FILTERS.map(({ value, label, count }) => (
                <Button key={value} type="button" size="sm" variant={filter === value ? "primary" : "secondary"} aria-pressed={filter === value} onClick={() => show(value)}>
                  {label} ({counts[count]})
                </Button>
              ))}
            </div>
            <ul ref={listRef} tabIndex={-1} aria-label="Parts of the text" aria-busy={isBusy} className={cn("space-y-3 rounded-lg", focusRing)}>
              {parts.map((part) => (
                <SourcePart key={part.id} part={part} number={part.id + 1} onChoose={choose} disabled={isBusy} />
              ))}
            </ul>
            {parts.length === 0 && <EmptyState title="No parts here" description={filter === "used" ? "Nothing from this source is used in exams." : "Nothing was left out."} />}
            {pageCount > 1 && (
              <nav aria-label="Pages of parts" className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">Page {shownPage} of {pageCount}</p>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" disabled={isBusy || shownPage <= 1} onClick={() => turnTo(shownPage - 1)}>Previous</Button>
                  <Button type="button" variant="secondary" disabled={isBusy || shownPage >= pageCount} onClick={() => turnTo(shownPage + 1)}>Next</Button>
                </div>
              </nav>
            )}
          </>
        )}
      </MainLandmark>
    </div>
  );
}
