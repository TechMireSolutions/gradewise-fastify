"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FaFilePdf } from "react-icons/fa";
import { Button } from "@/components/ui/index.js";
import { downloadReportCard } from "@/utils/reportCard.js";

/** Saves the report card as a PDF. `report` as the server sends it, with the student's `exams`. */
export default function ReportCardButton({ report, instituteName, ...props }) {
  const [isBusy, setIsBusy] = useState(false);
  const handleClick = async () => {
    setIsBusy(true);
    try {
      await downloadReportCard({ report, instituteName });
    } catch (error) {
      console.error("Report card error:", error);
      toast.error("The report card could not be created. Please try again.");
    } finally {
      setIsBusy(false);
    }
  };
  return (
    <Button type="button" onClick={handleClick} loading={isBusy} {...props}>
      <FaFilePdf aria-hidden="true" />
      Download report card
    </Button>
  );
}
