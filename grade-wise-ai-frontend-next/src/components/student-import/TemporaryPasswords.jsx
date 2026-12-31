import { useState } from "react";
import { FaDownload, FaKey, FaPrint } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { statusTone } from "@/lib/ui.js";
import { Button, FormFieldError } from "@/components/ui/index.js";
import { downloadCsv } from "@/utils/exportCsv.js";
import { downloadPasswordSlips } from "@/utils/passwordSlips.js";
import { buildPasswordsCsv, countStudents } from "@/utils/studentImport.js";

/** Downloads for passwords that the server sent once. `onSaved` runs after either download. */
export default function TemporaryPasswords({ credentials, isSaved, onSaved }) {
  const [isPrinting, setIsPrinting] = useState(false);
  const [error, setError] = useState(null);
  const getSignInUrl = () => `${window.location.origin}/login`;

  const saveSlips = async () => {
    setIsPrinting(true);
    setError(null);
    try {
      await downloadPasswordSlips(credentials, getSignInUrl());
      onSaved();
    } catch (err) {
      console.error("Could not create the password slips:", err);
      setError("The slips could not be created. Download the list instead.");
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <div className={cn("space-y-4 rounded-lg border p-4", statusTone[isSaved ? "success" : "warning"])}>
      <div className="flex items-start gap-3">
        <FaKey className="mt-1 shrink-0" aria-hidden="true" />
        <div className="text-pretty" role="status">
          <p className="font-semibold">Temporary passwords for {countStudents(credentials.length)}</p>
          <p className="text-sm">
            {isSaved
              ? "Downloaded. Keep the file private and delete it once the passwords are handed out."
              : "Download them now. For safety they are not stored and cannot be shown again."}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          type="button"
          variant={isSaved ? "secondary" : "primary"}
          onClick={() => {
            downloadCsv(buildPasswordsCsv(credentials, getSignInUrl()), "temporary_passwords.csv");
            onSaved();
          }}
        >
          <FaDownload aria-hidden="true" />
          Download list (CSV)
        </Button>
        <Button type="button" variant="secondary" onClick={saveSlips} loading={isPrinting}>
          {!isPrinting && <FaPrint aria-hidden="true" />}
          Download slips to print (PDF)
        </Button>
      </div>
      <FormFieldError message={error} />
    </div>
  );
}
