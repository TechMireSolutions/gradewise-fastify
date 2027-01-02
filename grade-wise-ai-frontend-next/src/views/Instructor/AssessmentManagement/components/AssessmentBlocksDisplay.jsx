"use client";

import { Fragment } from "react";
import { cn } from "@/lib/cn.js";
import { tableHead, tableHeadCell } from "@/lib/ui.js";
import BlockNotes from "./BlockNotes.jsx";
import { findQuestionType } from "@/config/questionTypes/index.js";
import { describeBlockFocus } from "../utils/assessmentSummary.js";
import { formatDuration } from "@/utils/formatDate.js";
import { summarizeMarking } from "@/utils/markingRules.js";
import { formatQuestionType } from "@/utils/questionResult.js";

/** One block as the table row and the mobile card both show it. */
function toRow(block) {
  const type = block.question_type || block.questionType;
  const size = findQuestionType(type)?.size;
  const sizes = Object.entries(size?.fields ?? {}).map(([field, apiField]) => block[apiField] || block[field] || size.default);
  return {
    type,
    count: block.question_count || block.questionCount,
    duration: block.duration_per_question || block.durationPerQuestion,
    options: sizes.join("/") || "N/A",
    positiveMarks: block.positive_marks ?? block.positiveMarks ?? 1,
    negativeMarks: Math.abs(Number(block.negative_marks ?? block.negativeMarks ?? 0)),
    focus: [
      ...(block.passage === null || block.passage === undefined ? [] : [`About passage ${block.passage + 1}`]),
      ...describeBlockFocus({
        questionType: type,
        settings: block.settings,
        difficulty: block.difficulty,
        thinkingLevel: block.thinking_level,
        pageFrom: block.page_from,
        pageTo: block.page_to,
      }),
    ],
    instructions: block.instructions,
    marking: summarizeMarking({
      questionType: type,
      negativeMarks: block.negative_marks ?? block.negativeMarks,
      marking: block.marking,
      settings: block.settings,
    }),
  };
}

const hasNotes = ({ focus, instructions, marking }) => focus.length > 0 || Boolean(instructions || marking);

const NO_BLOCKS = <p className="text-sm text-muted-foreground">No question blocks configured</p>;

export default function AssessmentBlocksDisplay({ blocks = [] }) {
  const rows = blocks.map(toRow);

  return (
    <div>
      {/* Desktop View */}
      <section className="hidden lg:block">
        <h2 className="mb-3 text-lg font-semibold text-foreground">Question Blocks</h2>

        {rows.length > 0 ? (
          <div className="-mx-6">
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Question blocks table">
              <table className="min-w-full">
                <thead>
                  <tr className={tableHead}>
                    <th className={tableHeadCell}>
                      Type
                    </th>
                    <th className={tableHeadCell}>
                      Count
                    </th>
                    <th className={tableHeadCell}>
                      Time/Q
                    </th>
                    <th className={tableHeadCell}>
                      Options
                    </th>
                    <th className={tableHeadCell}>
                      +Marks
                    </th>
                    <th className={tableHeadCell}>
                      -Marks
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((b, i) => (
                    <Fragment key={i}>
                    <tr className={cn(hasNotes(b) && "border-b-0!")}>
                      <td className="px-6 py-3 text-sm text-secondary-foreground">
                        <span className="font-medium capitalize text-foreground">{formatQuestionType(b.type)}</span>
                      </td>
                      <td className="px-6 py-3 text-sm text-secondary-foreground font-medium">
                        {b.count}
                      </td>
                      <td className="px-6 py-3 text-sm text-muted-foreground">
                        {formatDuration(b.duration)}
                      </td>
                      <td className="px-6 py-3 text-sm text-muted-foreground">
                        {b.options}
                      </td>
                      <td className="px-6 py-3 text-sm">
                        +{b.positiveMarks}
                      </td>
                      <td className="px-6 py-3 text-sm">
                        {b.negativeMarks > 0 ? (
                          <span>−{b.negativeMarks}</span>
                        ) : (
                          <span className="text-muted-foreground">None</span>
                        )}
                      </td>
                    </tr>
                    {hasNotes(b) && (
                      <tr>
                        <td colSpan={6} className="px-6 pb-4">
                          <BlockNotes {...b} />
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          NO_BLOCKS
        )}
      </section>

      {/* Mobile Cards */}
      <section className="lg:hidden space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Question Blocks</h2>

        {rows.length > 0 ? (
          rows.map((b, i) => (
            <div
              key={i}
              style={{ contentVisibility: "auto", containIntrinsicSize: "auto 140px" }}
              className="border-t border-border pt-4"
            >
              <h3 className="mb-3 text-base font-medium text-foreground">
                {i + 1}. <span className="capitalize">{formatQuestionType(b.type)}</span>
              </h3>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">Count:</span>
                  <p className="font-semibold text-foreground">{b.count} Qs</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Duration:</span>
                  <p className="font-semibold text-foreground">{formatDuration(b.duration)}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Marks (+ / -):</span>
                  <p className="font-semibold text-foreground">
                    +{b.positiveMarks} / {b.negativeMarks > 0 ? `-${b.negativeMarks}` : "None"}
                  </p>
                </div>
              </div>
              {hasNotes(b) && <BlockNotes {...b} className="mt-3 border-t border-border pt-3" />}
            </div>
          ))
        ) : (
          NO_BLOCKS
        )}
      </section>
    </div>
  );
}
