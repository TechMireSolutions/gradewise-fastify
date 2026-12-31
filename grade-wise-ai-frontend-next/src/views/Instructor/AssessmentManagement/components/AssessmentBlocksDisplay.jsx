"use client";

import { Fragment } from "react";
import { cn } from "@/lib/cn.js";
import { tableHead, tableHeadCell, accentPanel, card, iconBadge, tableRowHover } from "@/lib/ui.js";
import { FaQuestionCircle } from "react-icons/fa";
import BlockAiNotes from "./BlockAiNotes.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { describeBlockFocus } from "../utils/assessmentBuilderUtils.js";
import { formatQuestionType } from "@/utils/questionResult.js";

/** One block as the table row and the mobile card both show it. */
function toRow(block) {
  const type = block.question_type || block.questionType;
  const optionLabels = {
    multiple_choice: block.num_options || block.numOptions || 4,
    matching: `${block.num_first_side || block.leftCount || 3}/${block.num_second_side || block.rightCount || 4}`,
  };
  return {
    type,
    count: block.question_count || block.questionCount,
    duration: block.duration_per_question || block.durationPerQuestion,
    options: optionLabels[type] ?? "N/A",
    positiveMarks: block.positive_marks ?? block.positiveMarks ?? 1,
    negativeMarks: Math.abs(Number(block.negative_marks ?? block.negativeMarks ?? 0)),
    focus: describeBlockFocus({ difficulty: block.difficulty, pageFrom: block.page_from, pageTo: block.page_to }),
    instructions: block.instructions,
  };
}

const hasAiNotes = ({ focus, instructions }) => focus.length > 0 || Boolean(instructions);

function BlocksHeading({ className }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className={cn("p-2.5 rounded-xl", iconBadge)}>
        <FaQuestionCircle className="text-white text-sm" aria-hidden="true" />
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
                    <tr className={cn(tableRowHover, hasAiNotes(b) && "border-b-0!")}>
                      <td className="px-6 py-4 text-sm text-secondary-foreground">
                        <StatusBadge variant="info" className="capitalize">
                          {formatQuestionType(b.type)}
                        </StatusBadge>
                      </td>
                      <td className="px-6 py-4 text-sm text-secondary-foreground font-medium">
                        {b.count}
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {b.duration}s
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
                    {hasAiNotes(b) && (
                      <tr>
                        <td colSpan={6} className="px-6 pb-4">
                          <BlockAiNotes {...b} />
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
            <div className={cn(accentPanel, "w-16 h-16 rounded-xl flex items-center justify-center mb-4")}>
              <FaQuestionCircle className="text-indigo-500 dark:text-indigo-400 text-2xl" />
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
              className="bg-input rounded-xl border border-border p-4 sm:p-5 hover:border-indigo-500/30 transition duration-200"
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
                  <p className="font-semibold text-foreground">{b.duration}s</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Marks (+ / -):</span>
                  <p className="font-semibold text-foreground">
                    +{b.positiveMarks} / {b.negativeMarks > 0 ? `-${b.negativeMarks}` : "None"}
                  </p>
                </div>
              </div>
              {hasAiNotes(b) && <BlockAiNotes {...b} className="mt-3 border-t border-border pt-3" />}
            </div>
          ))
        ) : (
          <p className="text-muted-foreground text-sm italic">No question blocks configured</p>
        )}
      </section>
    </div>
  );
}
