import type { PassageText } from "../../db/schema.js";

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
  /** What some questions are about, by position. Each one gets a section of its own. */
  passages?: PassageText[];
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
  /** How many words an answer may have. Only long answers have a limit. */
  wordLimit?: number;
  /** The position of the passage it is about. */
  passage?: number | null;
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
  /** The title of a section about a passage. */
  passage: string;
  /** Above a passage. `{from}` and `{to}` are the numbers of its questions. */
  passageHint: string;
  passageHintOne: string;
  /** What to do in a section, by question type, where the questions alone do not say it. */
  sectionHints: Record<string, string>;
  /** Before the items to sort into groups. */
  itemsToSort: string;
  /** Before the line for a number. */
  answer: string;
  /** Under a question with a long answer. `{count}` stands for the number. */
  upToWords: string;
  trueFalseOptions: [string, string];
  studentName: string;
  rollNo: string;
  answerKeyTitle: string;
  answerSheetTitle: string;
  answerSheetHint: string;
  /** Added when some questions have several right choices. `{numbers}` stands for them. */
  answerSheetSeveral: string;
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
    sectionLetters: ["أ", "ب", "ج", "د", "هـ", "و", "ز", "ح", "ط", "ي"],
    sectionTitles: {
      multiple_choice: "أسئلة الاختيار من متعدد",
      true_false: "صح أم خطأ",
      fill_in_the_blank: "املأ الفراغات",
      short_answer: "أسئلة الإجابات القصيرة",
      matching: "أسئلة المطابقة",
      multiple_select: "أسئلة الاختيار المتعدد الإجابات",
      ordering: "أسئلة الترتيب",
      categorizing: "أسئلة التصنيف",
      numerical: "أسئلة عددية",
      long_answer: "أسئلة مقالية",
    },
    columnA: "العمود أ",
    columnB: "العمود ب",
    wordBank: "اختر من الكلمات",
    passage: "نص القراءة",
    passageHint: "اقرأ النص، ثم أجب عن الأسئلة من {from} إلى {to}.",
    passageHintOne: "اقرأ النص، ثم أجب عن السؤال {from}.",
    sectionHints: {
      multiple_select: "اختر كل الإجابات الصحيحة.",
      ordering: "اكتب في كل مربع رقم ترتيب العنصر، بدءًا من 1.",
      categorizing: "اكتب كل عنصر تحت المجموعة التي ينتمي إليها.",
    },
    itemsToSort: "العناصر",
    answer: "الإجابة:",
    upToWords: "عدد الكلمات لا يتجاوز {count}.",
    trueFalseOptions: ["صواب", "خطأ"],
    studentName: "اسم الطالب:",
    rollNo: "رقم الجلوس:",
    answerKeyTitle: "مفتاح الإجابات",
    answerSheetTitle: "ورقة الإجابة",
    answerSheetHint: "ظلّل دائرة واحدة فقط لكل سؤال.",
    answerSheetSeveral: "في الأسئلة {numbers} ظلّل كل الدوائر الصحيحة.",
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
    sectionLetters: ["الف", "ب", "ج", "د", "هـ", "و", "ز", "ح", "ط", "ی"],
    sectionTitles: {
      multiple_choice: "سوالات چهارگزینه‌ای",
      true_false: "صحیح یا غلط",
      fill_in_the_blank: "جای خالی را پر کنید",
      short_answer: "سوالات پاسخ کوتاه",
      matching: "سوالات تطبیقی",
      multiple_select: "سوالات چندپاسخی",
      ordering: "سوالات مرتب‌سازی",
      categorizing: "سوالات دسته‌بندی",
      numerical: "سوالات عددی",
      long_answer: "سوالات تشریحی",
    },
    columnA: "ستون الف",
    columnB: "ستون ب",
    wordBank: "از این واژه‌ها انتخاب کنید",
    passage: "متن خواندنی",
    passageHint: "متن را بخوانید و سپس به سوال‌های {from} تا {to} پاسخ دهید.",
    passageHintOne: "متن را بخوانید و سپس به سوال {from} پاسخ دهید.",
    sectionHints: {
      multiple_select: "همه گزینه‌های درست را انتخاب کنید.",
      ordering: "در هر خانه شماره ترتیب آن مورد را از 1 بنویسید.",
      categorizing: "هر مورد را زیر گروه خودش بنویسید.",
    },
    itemsToSort: "موارد",
    answer: "پاسخ:",
    upToWords: "حداکثر {count} کلمه.",
    trueFalseOptions: ["صحیح", "غلط"],
    studentName: "نام دانش‌آموز:",
    rollNo: "شماره دانش‌آموزی:",
    answerKeyTitle: "کلید پاسخ",
    answerSheetTitle: "پاسخ‌برگ",
    answerSheetHint: "برای هر سوال فقط یک دایره را کامل پر کنید.",
    answerSheetSeveral: "در سوال‌های {numbers} همه دایره‌های درست را پر کنید.",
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
    sectionLetters: ["الف", "ب", "ج", "د", "ہ", "و", "ز", "ح", "ط", "ی"],
    sectionTitles: {
      multiple_choice: "کثیر الانتخابی سوالات",
      true_false: "درست یا غلط",
      fill_in_the_blank: "خالی جگہ پُر کریں",
      short_answer: "مختصر جوابات کے سوالات",
      matching: "کالم ملائیں",
      multiple_select: "ایک سے زیادہ درست جوابات",
      ordering: "ترتیب دیں",
      categorizing: "گروہ بندی کریں",
      numerical: "عددی سوالات",
      long_answer: "تفصیلی جوابات کے سوالات",
    },
    columnA: "کالم الف",
    columnB: "کالم ب",
    wordBank: "ان الفاظ میں سے چنیں",
    passage: "عبارت",
    passageHint: "عبارت پڑھیں، پھر سوال {from} سے {to} کے جواب دیں۔",
    passageHintOne: "عبارت پڑھیں، پھر سوال {from} کا جواب دیں۔",
    sectionHints: {
      multiple_select: "تمام درست جوابات منتخب کریں۔",
      ordering: "ہر خانے میں اس چیز کا ترتیب نمبر لکھیں، 1 سے شروع کریں۔",
      categorizing: "ہر چیز کو اس کے گروہ کے نیچے لکھیں۔",
    },
    itemsToSort: "اشیا",
    answer: "جواب:",
    upToWords: "زیادہ سے زیادہ {count} الفاظ۔",
    trueFalseOptions: ["درست", "غلط"],
    studentName: "طالب علم کا نام:",
    rollNo: "رول نمبر:",
    answerKeyTitle: "جوابات کی کنجی",
    answerSheetTitle: "جوابی شیٹ",
    answerSheetHint: "ہر سوال کے لیے صرف ایک دائرہ مکمل بھریں۔",
    answerSheetSeveral: "سوال {numbers} میں تمام درست دائرے بھریں۔",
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
    sectionLetters: ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"],
    sectionTitles: {
      multiple_choice: "Multiple Choice Questions",
      true_false: "True / False",
      fill_in_the_blank: "Fill in the Blanks",
      short_answer: "Short Answer Questions",
      matching: "Matching Questions",
      multiple_select: "Multiple Answer Questions",
      ordering: "Ordering Questions",
      categorizing: "Sorting Questions",
      numerical: "Numerical Questions",
      long_answer: "Long Answer Questions",
    },
    columnA: "Column A",
    columnB: "Column B",
    wordBank: "Choose from these words",
    passage: "Reading Passage",
    passageHint: "Read the passage, then answer questions {from} to {to}.",
    passageHintOne: "Read the passage, then answer question {from}.",
    sectionHints: {
      multiple_select: "Choose every right answer.",
      ordering: "Number the items in the right order, starting with 1.",
      categorizing: "Write each item under the group it belongs to.",
    },
    itemsToSort: "Items",
    answer: "Answer:",
    upToWords: "Write at most {count} words.",
    trueFalseOptions: ["True", "False"],
    studentName: "Student Name:",
    rollNo: "Roll No:",
    answerKeyTitle: "Answer Key",
    answerSheetTitle: "Answer Sheet",
    answerSheetHint: "Fill in one circle completely for each question.",
    answerSheetSeveral: "In questions {numbers}, fill in every right circle.",
    attemptAny: "Attempt any {count} of {total} questions.",
    version: "Version",
    marksRow: "Marks",
    marksGiven: "Marks Given",
    marksSum: "Total",
    pageLabel: "Page",
    ofLabel: "of",
  },
};
