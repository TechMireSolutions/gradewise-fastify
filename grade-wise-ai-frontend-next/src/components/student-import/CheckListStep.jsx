import { FaUserPlus } from "react-icons/fa";
import { Button, ErrorState, FormFieldError } from "@/components/ui/index.js";
import { countStudents, hasProblem } from "@/utils/studentImport.js";
import ColumnPicker from "./ColumnPicker.jsx";
import ImportList from "./ImportList.jsx";
import SignInMethodField from "./SignInMethodField.jsx";

/** Shows what each row will do before anything is saved. */
export default function CheckListStep({ studentImport, children }) {
  const { students, importable, isChecking, checkError, busy, error } = studentImport;
  const problems = students.filter(hasProblem).length;
  const newStudents = importable.filter(({ status }) => status === "new");
  const newCount = newStudents.length;
  const withoutEmail = newStudents.filter(({ email }) => !email).length;
  const isImporting = busy === "import";

  return (
    <div>
      <div className="space-y-4 border-b border-border p-4 sm:p-6">
        <ColumnPicker studentImport={studentImport} />
        {checkError ? (
          <ErrorState title="Could not check the list" message={checkError} onRetry={studentImport.retryCheck} className="border-0 shadow-none" />
        ) : (
          <p className="text-sm tabular-nums text-foreground" role="status">
            {isChecking
              ? "Checking the list..."
              : `${newCount} new, ${importable.length - newCount} already registered, ${problems} with a problem.`}
          </p>
        )}
      </div>

      {students.length > 0 && <ImportList studentImport={studentImport} />}

      <div className="space-y-6 border-t border-border p-4 sm:p-6">
        {newCount > withoutEmail && (
          <SignInMethodField
            value={studentImport.signInMethod}
            onChange={studentImport.setSignInMethod}
            disabled={isImporting}
          />
        )}
        {withoutEmail > 0 && (
          <p className="text-sm text-foreground text-pretty">
            {countStudents(withoutEmail)} without email: you download temporary passwords to hand out. They sign in with the
            institute&apos;s code and their roll number, such as CITY-1042.
          </p>
        )}
        {children}
        <FormFieldError message={error} />
        {problems > 0 && importable.length > 0 && !isChecking && (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            {countStudents(problems)} with a problem will be left out.
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={studentImport.startOver} disabled={isImporting}>
            Choose another list
          </Button>
          <Button
            type="button"
            onClick={studentImport.submit}
            loading={isImporting}
            disabled={isImporting || isChecking || Boolean(checkError) || importable.length === 0}
          >
            {!isImporting && <FaUserPlus aria-hidden="true" />}
            {isImporting ? "Importing..." : `Import ${countStudents(importable.length)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
