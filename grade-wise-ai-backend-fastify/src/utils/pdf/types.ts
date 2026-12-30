export interface PhysicalPaperOptions {
  instituteName: string;
  teacherName: string;
  subjectName: string;
  paperDate: string;
  paperTime: string;
  paperDuration: string;
  totalMarks: number;
  notes?: string;
  pageSize: "A4" | "A5" | "LETTER";
  headerFontSize: number;
  bodyFontSize: number;
  optionFontSize?: number;
  questions: PaperQuestion[];
  language?: string;
  includeAnswerKey?: boolean;
  includeStudentInfo?: boolean;
  groupBySection?: boolean;
  showMarksPerQuestion?: boolean;
  shortAnswerLines?: number;
  showPageNumbers?: boolean;
}

export interface PaperQuestion {
  questionNumber: number;
  questionText: string;
  questionType: string;
  options?: string[];
  leftItems?: string[];
  rightItems?: string[];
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
  teacher: string;
  total: string;
  duration: string;
  instructions: string;
  question: string;
  marks: string;
  date: string;
  time: string;
  options: string[];
  sectionPrefix: string;
  sectionLetters: string[];
  sectionTitles: Record<string, string>;
  columnA: string;
  columnB: string;
  trueFalseOptions: [string, string];
  studentName: string;
  rollNo: string;
  answerKeyTitle: string;
  pageLabel: string;
  ofLabel: string;
}

export const RTL_LANG_CODES = ["ur", "ar", "fa", "sd", "ps"] as const;

export const LABELS: Record<string, LangLabels> = {
  ar: {
    subject: "المادة:",
    teacher: "المعلم:",
    total: "المجموع الكلي:",
    duration: "المدة:",
    instructions: "التعليمات:",
    question: "السؤال",
    marks: "علامة",
    date: "التاريخ:",
    time: "الوقت:",
    options: ["أ", "ب", "ج", "د", "هـ", "و"],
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
    trueFalseOptions: ["صواب", "خطأ"],
    studentName: "اسم الطالب:",
    rollNo: "رقم الجلوس:",
    answerKeyTitle: "مفتاح الإجابات",
    pageLabel: "صفحة",
    ofLabel: "من",
  },
  fa: {
    subject: "موضوع:",
    teacher: "معلم:",
    total: "مجموع نمرات:",
    duration: "مدت:",
    instructions: "دستورالعمل:",
    question: "سوال",
    marks: "نمره",
    date: "تاریخ:",
    time: "زمان:",
    options: ["ا", "ب", "ج", "د", "هـ", "و"],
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
    trueFalseOptions: ["صحیح", "غلط"],
    studentName: "نام دانش‌آموز:",
    rollNo: "شماره دانشجویی:",
    answerKeyTitle: "کلید پاسخ",
    pageLabel: "صفحه",
    ofLabel: "از",
  },
  ur: {
    subject: "مضمون:",
    teacher: "استاد:",
    total: "کل نمبر:",
    duration: "دورانیہ:",
    instructions: "ہدایات:",
    question: "سوال",
    marks: "نمبر",
    date: "تاریخ:",
    time: "وقت:",
    options: ["ا", "ب", "ج", "د", "ہ", "و"],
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
    trueFalseOptions: ["درست", "غلط"],
    studentName: "طالب علم کا نام:",
    rollNo: "رول نمبر:",
    answerKeyTitle: "جوابات کی کنجی",
    pageLabel: "صفحہ",
    ofLabel: "از",
  },
  en: {
    subject: "Subject:",
    teacher: "Teacher:",
    total: "Total Marks:",
    duration: "Duration:",
    instructions: "Instructions:",
    question: "Question",
    marks: "marks",
    date: "Date:",
    time: "Time:",
    options: ["A", "B", "C", "D", "E", "F"],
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
    trueFalseOptions: ["True", "False"],
    studentName: "Student Name:",
    rollNo: "Roll No:",
    answerKeyTitle: "Answer Key",
    pageLabel: "Page",
    ofLabel: "of",
  },
};
