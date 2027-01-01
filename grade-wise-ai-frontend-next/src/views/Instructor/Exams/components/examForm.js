/** The fields of a new or an edited exam, for `FormDialog`. */
export const EXAM_FIELDS = [
  { name: "title", label: "Name of the exam", placeholder: "e.g., Mid-Term 2027", dir: "auto", autoFocus: true },
  {
    name: "releaseMode",
    label: "When do students see their results?",
    options: [
      { value: "manual", label: "When I release them" },
      { value: "at_once", label: "At once, after each subject" },
    ],
    hint: "With results come the total, the class average and their own rank. Nobody sees other students' names or marks.",
  },
];
