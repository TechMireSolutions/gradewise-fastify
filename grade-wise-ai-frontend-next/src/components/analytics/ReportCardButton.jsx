import PdfDownloadButton from "./PdfDownloadButton.jsx";
import { downloadReportCard } from "@/utils/reportCard.js";

/** Saves the report card as a PDF. `report` as the server sends it, with the student's `exams`. */
export default function ReportCardButton({ report, instituteName, ...props }) {
  return (
    <PdfDownloadButton onDownload={() => downloadReportCard({ report, instituteName })} {...props}>
      Download report card
    </PdfDownloadButton>
  );
}
