export type PaperTextSize = "small" | "normal" | "large";
/** Where a section after the first one begins. */
export type SectionStart = "continue" | "column" | "page";

export interface PhysicalPaperOptions {
  instituteName: string;
  teacherName: string;
  subjectName: string;
  /** Such as "Mid-Term Exam 2026". */
  examTitle?: string;
  className?: string;
  paperDate: string;
  paperTime?: string;
  paperDuration: string;
  totalMarks: number;
  notes?: string;
  /** JPEG bytes. */
  logo?: Buffer;
  pageSize: "A4" | "A5" | "LETTER";
  textSize?: PaperTextSize;
  /** A5 pages are too narrow for two columns and always use one. */
  columns?: 1 | 2;
  sectionStart?: SectionStart;
  /** By question type, how many of a section's questions students answer, when not all. */
  sectionAttempts?: Record<string, number>;
  questions: PaperQuestion[];
  language?: string;
  includeStudentInfo?: boolean;
  includeAnswerSheet?: boolean;
  showMarksPerQuestion?: boolean;
  /** Lines to write a short answer on: as many as the question has marks, or a fixed number. */
  shortAnswerLines?: number | "marks";
  /** A table on the first page for the marks given in each section. */
  showMarksTable?: boolean;
  /** Large pale text across every page of the paper. */
  watermark?: string;
  /** How many versions of the paper exist, and which one to print, counted from 0. */
  versionCount?: number;
  version?: number;
}

export interface PaperQuestion {
  questionNumber: number;
  questionText: string;
  questionType: string;
  options?: string[];
  leftItems?: string[];
  rightItems?: string[];
  /** Items of the second column that fit nothing. */
  extraItems?: string[];
  correctAnswer?: string;
  marks: number;
}

export interface PdfValidationResult {
  isValid: boolean;
  issues: string[];
  buffer: Buffer;
}

export interface LangLabels {
  subject: string;
  className: string;
  teacher: string;
  total: string;
  duration: string;
  instructions: string;
  question: string;
  /** One mark, and any other number of marks. */
  mark: string;
  marks: string;
  date: string;
  time: string;
  options: string[];
  sectionPrefix: string;
  sectionLetters: string[];
  sectionTitles: Record<string, string>;
  columnA: string;
  columnB: string;
  /** Before the words that fit the blanks. */
  wordBank: string;
  trueFalseOptions: [string, string];
  studentName: string;
  rollNo: string;
  answerKeyTitle: string;
  answerSheetTitle: string;
  answerSheetHint: string;
  /** `{count}` and `{total}` stand for the numbers. */
  attemptAny: string;
  version: string;
  /** Rows and last column of the marks table. */
  marksRow: string;
  marksGiven: string;
  marksSum: string;
  pageLabel: string;
  ofLabel: string;
}

export const RTL_LANG_CODES = ["ur", "ar", "fa", "sd", "ps"] as const;

export const LABELS: Record<string, LangLabels> = {
  ar: {
    subject: "المادة:",
    className: "الصف:",
    teacher: "المعلم:",
    total: "المجموع الكلي:",
    duration: "المدة:",
    instructions: "التعليمات:",
    question: "السؤال",
    mark: "علامة",
    marks: "علامة",
    date: "التاريخ:",
    time: "الوقت:",
    options: ["أ", "ب", "ج", "د", "هـ", "و", "ز", "ح", "ط", "ي", "ك", "ل", "م"],
    sectionPrefix: "القسم",
    sectionLetters: ["أ", "ب", "ج", "د", "هـ", "و"],
    sectionTitles: {
      multiple_choice: "أسئلة الاختيار من متعدد",
      true_false: "صح أم خطأ",
      fill_in_the_blank: "املأ الفراغات",
      short_answer: "أسئلة الإجابات القصيرة",
      matching: "أسئلة المطابقة",
    },
    columnA: "العمود أ",
    columnB: "العمود ب",
    wordBank: "اختر من الكلمات",
    trueFalseOptions: ["صواب", "خطأ"],
    studentName: "اسم الطالب:",
    rollNo: "رقم الجلوس:",
    answerKeyTitle: "مفتاح الإجابات",
    answerSheetTitle: "ورقة الإجابة",
    answerSheetHint: "ظلّل دائرة واحدة فقط لكل سؤال.",
    attemptAny: "عدد الأسئلة المطلوب الإجابة عنها: {count} من {total}",
    version: "النموذج",
    marksRow: "العلامات",
    marksGiven: "العلامات المستحقة",
    marksSum: "المجموع",
    pageLabel: "صفحة",
    ofLabel: "من",
  },
  fa: {
    subject: "درس:",
    className: "کلاس:",
    teacher: "معلم:",
    total: "مجموع نمرات:",
    duration: "مدت:",
    instructions: "دستورالعمل:",
    question: "سوال",
    mark: "نمره",
    marks: "نمره",
    date: "تاریخ:",
    time: "زمان:",
    options: ["ا", "ب", "ج", "د", "هـ", "و", "ز", "ح", "ط", "ی", "ک", "ل", "م"],
    sectionPrefix: "بخش",
    sectionLetters: ["الف", "ب", "ج", "د", "هـ", "و"],
    sectionTitles: {
      multiple_choice: "سوالات چهارگزینه‌ای",
      true_false: "صحیح یا غلط",
      fill_in_the_blank: "جای خالی را پر کنید",
      short_answer: "سوالات پاسخ کوتاه",
      matching: "سوالات تطبیقی",
    },
    columnA: "ستون الف",
    columnB: "ستون ب",
    wordBank: "از این واژه‌ها انتخاب کنید",
    trueFalseOptions: ["صحیح", "غلط"],
    studentName: "نام دانش‌آموز:",
    rollNo: "شماره دانش‌آموزی:",
    answerKeyTitle: "کلید پاسخ",
    answerSheetTitle: "پاسخ‌برگ",
    answerSheetHint: "برای هر سوال فقط یک دایره را کامل پر کنید.",
    attemptAny: "از {total} سوال، به {count} سوال به دلخواه پاسخ دهید.",
    version: "نسخه",
    marksRow: "نمره",
    marksGiven: "نمره کسب‌شده",
    marksSum: "جمع",
    pageLabel: "صفحه",
    ofLabel: "از",
  },
  ur: {
    subject: "مضمون:",
    className: "جماعت:",
    teacher: "استاد:",
    total: "کل نمبر:",
    duration: "دورانیہ:",
    instructions: "ہدایات:",
    question: "سوال",
    mark: "نمبر",
    marks: "نمبر",
    date: "تاریخ:",
    time: "وقت:",
    options: ["ا", "ب", "ج", "د", "ہ", "و", "ز", "ح", "ط", "ی", "ک", "ل", "م"],
    sectionPrefix: "حصہ",
    sectionLetters: ["الف", "ب", "ج", "د", "ہ", "و"],
    sectionTitles: {
      multiple_choice: "کثیر الانتخابی سوالات",
      true_false: "درست یا غلط",
      fill_in_the_blank: "خالی جگہ پُر کریں",
      short_answer: "مختصر جوابات کے سوالات",
      matching: "کالم ملائیں",
    },
    columnA: "کالم الف",
    columnB: "کالم ب",
    wordBank: "ان الفاظ میں سے چنیں",
    trueFalseOptions: ["درست", "غلط"],
    studentName: "طالب علم کا نام:",
    rollNo: "رول نمبر:",
    answerKeyTitle: "جوابات کی کنجی",
    answerSheetTitle: "جوابی شیٹ",
    answerSheetHint: "ہر سوال کے لیے صرف ایک دائرہ مکمل بھریں۔",
    attemptAny: "{total} میں سے کوئی سے {count} سوالات حل کریں۔",
    version: "ورژن",
    marksRow: "نمبر",
    marksGiven: "حاصل کردہ نمبر",
    marksSum: "کل",
    pageLabel: "صفحہ",
    ofLabel: "از",
  },
  en: {
    subject: "Subject:",
    className: "Class:",
    teacher: "Teacher:",
    total: "Total Marks:",
    duration: "Duration:",
    instructions: "Instructions:",
    question: "Question",
    mark: "mark",
    marks: "marks",
    date: "Date:",
    time: "Time:",
    options: ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M"],
    sectionPrefix: "Section",
    sectionLetters: ["A", "B", "C", "D", "E", "F"],
    sectionTitles: {
      multiple_choice: "Multiple Choice Questions",
      true_false: "True / False",
      fill_in_the_blank: "Fill in the Blanks",
      short_answer: "Short Answer Questions",
      matching: "Matching Questions",
    },
    columnA: "Column A",
    columnB: "Column B",
    wordBank: "Choose from these words",
    trueFalseOptions: ["True", "False"],
    studentName: "Student Name:",
    rollNo: "Roll No:",
    answerKeyTitle: "Answer Key",
    answerSheetTitle: "Answer Sheet",
    answerSheetHint: "Fill in one circle completely for each question.",
    attemptAny: "Attempt any {count} of {total} questions.",
    version: "Version",
    marksRow: "Marks",
    marksGiven: "Marks Given",
    marksSum: "Total",
    pageLabel: "Page",
    ofLabel: "of",
  },
};
