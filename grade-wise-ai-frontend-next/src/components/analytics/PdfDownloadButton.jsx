"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FaFilePdf } from "react-icons/fa";
import { Button } from "@/components/ui/index.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** Makes and saves a PDF with `onDownload`, and says so when that fails. Takes the props of `Button`. */
export default function PdfDownloadButton({ onDownload, children, ...props }) {
  const [isBusy, setIsBusy] = useState(false);
  const handleClick = async () => {
    setIsBusy(true);
    try {
      await onDownload();
    } catch (error) {
      console.error("PDF error:", error);
      toast.error(getErrorMessage(error.response ? error : null, "The PDF could not be created. Please try again."));
    } finally {
      setIsBusy(false);
    }
  };
  return (
    <Button type="button" onClick={handleClick} loading={isBusy} {...props}>
      {!isBusy && <FaFilePdf aria-hidden="true" />}
      {children}
    </Button>
  );
}
