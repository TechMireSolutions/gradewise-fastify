"use client";

import { useState } from "react";
import { FaArrowLeft } from "react-icons/fa";
import { useInstituteClasses } from "@/hooks/useInstitutes.js";
import StudentImport from "@/components/student-import/StudentImport.jsx";
import { Button } from "@/components/ui/index.js";
import useInstituteStudentList from "../hooks/useInstituteStudentList.js";
import ClassSelect from "./ClassSelect.jsx";
import InstituteStudentList from "./InstituteStudentList.jsx";
import StudentDialogs from "./StudentDialogs.jsx";

/**
 * The institute's students, or those a teacher may see. Owners and admins also add and change them.
 * `studentImport` comes from the page, so that leaving the tab loses neither a list nor passwords.
 */
export default function StudentsPanel({ institute, classId, onClassChange, studentImport }) {
  const { classes } = useInstituteClasses(institute.id);
  const list = useInstituteStudentList(institute.id, classId);
  const [isImporting, setIsImporting] = useState(studentImport.step !== "add");
  /** `{ type, student }`: "add", "roll", "remove", "reissue", "addToClass" or "removeFromClass". */
  const [dialog, setDialog] = useState(null);

  if (isImporting && institute.canManage) {
    return (
      <>
        <Button type="button" variant="secondary" className="mb-4" onClick={() => setIsImporting(false)}>
          <FaArrowLeft className="text-xs" aria-hidden="true" />
          Back to students
        </Button>
        <StudentImport studentImport={studentImport}>
          {classes.length > 0 && (
            <ClassSelect
              id="import-class"
              label="Also put them in a class (optional)"
              emptyLabel="No class"
              classes={classes}
              value={studentImport.classId}
              onChange={studentImport.setClassId}
            />
          )}
        </StudentImport>
      </>
    );
  }

  return (
    <>
      <InstituteStudentList
        institute={institute}
        classes={classes}
        classId={classId}
        onClassChange={onClassChange}
        list={list}
        onImport={() => setIsImporting(true)}
        onAct={(type, student) => setDialog({ type, student })}
      />
      {dialog && (
        <StudentDialogs
          institute={institute}
          classes={classes}
          classId={classId}
          list={list}
          {...dialog}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
