"use client";

import { Fragment } from "react";
import { cn } from "@/lib/cn.js";
import { tableHead, tableHeadCell, accentPanel, card, iconBadge, tableRowHover } from "@/lib/ui.js";
import { FaQuestionCircle } from "react-icons/fa";
import BlockNotes from "./BlockNotes.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { findQuestionType } from "@/config/questionTypes/index.js";
import { describeBlockFocus, formatDuration } from "../utils/assessmentSummary.js";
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

function BlocksHeading({ className }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className={iconBadge}>
        <FaQuestionCircle className="text-sm" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">Question Blocks</h2>
    </div>
  );
}

export default function AssessmentBlocksDisplay({ blocks = [] }) {
  const rows = blocks.map(toRow);

  return (
    <div>
      {/* Desktop View */}
      <section className="hidden lg:block">
        <BlocksHeading className="mb-5" />

        {rows.length > 0 ? (
          <div className={cn(card, "overflow-hidden")}>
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
                    <tr className={cn(tableRowHover, hasNotes(b) && "border-b-0!")}>
                      <td className="px-6 py-4 text-sm text-secondary-foreground">
                        <StatusBadge variant="info" className="capitalize">
                          {formatQuestionType(b.type)}
                        </StatusBadge>
                      </td>
                      <td className="px-6 py-4 text-sm text-secondary-foreground font-medium">
                        {b.count}
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {formatDuration(b.duration)}
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {b.options}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <StatusBadge variant="success">
                          +{b.positiveMarks}
                        </StatusBadge>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {b.negativeMarks > 0 ? (
                          <StatusBadge variant="danger">-{b.negativeMarks}</StatusBadge>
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
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <div className={cn(accentPanel, "w-16 h-16 rounded-lg flex items-center justify-center mb-4")}>
              <FaQuestionCircle className="text-primary text-2xl" />
            </div>
            <p className="text-muted-foreground text-sm italic">No question blocks configured</p>
          </div>
        )}
      </section>

      {/* Mobile Cards */}
      <section className="lg:hidden space-y-4">
        <BlocksHeading />

        {rows.length > 0 ? (
          rows.map((b, i) => (
            <div
              key={i}
              style={{ contentVisibility: "auto", containIntrinsicSize: "auto 140px" }}
              className="bg-input rounded-lg border border-border p-4 sm:p-5 hover:border-primary/30 transition duration-200"
            >
              <div className="flex items-center justify-between mb-4">
                <StatusBadge variant="info">
                  Block {i + 1}
                </StatusBadge>
                <StatusBadge variant="neutral" className="capitalize">
                  {formatQuestionType(b.type)}
                </StatusBadge>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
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
          <p className="text-muted-foreground text-sm italic">No question blocks configured</p>
        )}
      </section>
    </div>
  );
}
