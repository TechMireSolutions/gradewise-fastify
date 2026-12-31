import { useRef, useState } from "react";
import { FaDownload, FaFileUpload, FaPaste } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { Button, FormFieldError, Label, Textarea } from "@/components/ui/index.js";
import { downloadCsv } from "@/utils/exportCsv.js";
import { readRowsFromFile, readRowsFromText } from "@/utils/readStudentList.js";
import { buildTemplateCsv, MAX_IMPORT_STUDENTS } from "@/utils/studentImport.js";

/** Takes the list as a file, dropped or chosen, or as pasted rows. */
export default function AddListStep({ studentImport }) {
  const { addList, busy, error, isForInstitute } = studentImport;
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [text, setText] = useState("");
  const isBusy = busy !== null;

  const addFile = (file) => {
    if (file && !isBusy) addList(() => readRowsFromFile(file));
  };
  const handleChoose = (event) => {
    const [file] = event.target.files;
    // Cleared so that choosing the same file again, once corrected, counts as a change.
    event.target.value = "";
    addFile(file);
  };
  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    addFile(event.dataTransfer.files[0]);
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-sm text-muted-foreground text-pretty">
          Your list needs a name and {isForInstitute ? "an email address or a roll number" : "an email address"} for each
          student, up to {MAX_IMPORT_STUDENTS} at a time.
          {isForInstitute && " Students without email sign in with the institute's code and their roll number."} Other
          columns are ignored.
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={() => downloadCsv(buildTemplateCsv({ hasRollNumbers: isForInstitute }), "students_template.csv")}>
          <FaDownload aria-hidden="true" />
          Download template
        </Button>
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex flex-col items-center gap-3 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors",
          isDragging ? "border-primary bg-primary/10" : "border-border bg-input/50"
        )}
      >
        <FaFileUpload className="text-3xl text-primary" aria-hidden="true" />
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.csv,.tsv,.txt"
          onChange={handleChoose}
          aria-label="Student list file"
          className="sr-only"
          tabIndex={-1}
        />
        <Button type="button" onClick={() => inputRef.current.click()} loading={busy === "read"} disabled={isBusy}>
          Choose a file
        </Button>
        <p className="text-sm text-muted-foreground">or drop it here. Excel (.xlsx) or CSV, up to 2 MB.</p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          addList(() => readRowsFromText(text));
        }}
        className="space-y-3"
      >
        <Label htmlFor="student-list-text">Or paste rows from a spreadsheet</Label>
        <Textarea
          id="student-list-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={5}
          dir="auto"
          placeholder={isForInstitute ? "Name\tEmail\tRoll number\nAyesha Khan\tayesha@example.com\t1042" : "Name\tEmail\nAyesha Khan\tayesha@example.com"}
        />
        <Button type="submit" variant="secondary" disabled={isBusy || !text.trim()}>
          <FaPaste aria-hidden="true" />
          Use pasted rows
        </Button>
      </form>

      <FormFieldError message={error} />
    </div>
  );
}
