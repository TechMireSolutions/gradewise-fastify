import { getReportLabels } from "./reportLabels.js";

/** How questions are marked, in words. Every screen takes them from here, so that they cannot disagree. */

const TEXT = {
  en: {
    title: "How you will be marked",
    intro: "A question you leave empty scores 0.",
    questions: "Questions",
    marksEach: "Marks for each",
    marks: "Marks",
    wrongAnswer: "Wrong answer",
    noPenalty: "No marks are taken for a wrong answer.",
    perPair: "You get marks for each correct pair.",
    perPairPenalty: "Marks are taken only if no pair is correct.",
    allPairs: "Every pair must be correct to get the marks.",
    sameMeaning: "Other words with the same meaning are accepted.",
    exactWord: "Only the exact word counts. Capital letters do not matter.",
    modelAnswer: "Your answer is compared with a model answer, and can get part of the marks.",
    criteria: "Your answer is marked on:",
    facts: "Correct facts",
    explanation: "Explanation",
    terms: "Key terms",
  },
  ur: {
    title: "آپ کو نمبر کیسے ملیں گے",
    intro: "خالی چھوڑے گئے سوال کے 0 نمبر ہیں۔",
    questions: "سوالات",
    marksEach: "ہر سوال کے نمبر",
    marks: "نمبر",
    wrongAnswer: "غلط جواب",
    noPenalty: "غلط جواب پر نمبر نہیں کاٹے جائیں گے۔",
    perPair: "ہر درست جوڑے کے نمبر ملیں گے۔",
    perPairPenalty: "نمبر صرف اس وقت کاٹے جائیں گے جب کوئی جوڑا درست نہ ہو۔",
    allPairs: "نمبر حاصل کرنے کے لیے تمام جوڑے درست ہونا ضروری ہیں۔",
    sameMeaning: "اسی معنی کے دوسرے الفاظ بھی قبول کیے جائیں گے۔",
    exactWord: "صرف بالکل وہی لفظ درست مانا جائے گا۔",
    modelAnswer: "آپ کے جواب کا موازنہ نمونے کے جواب سے کیا جائے گا، اور جزوی نمبر بھی مل سکتے ہیں۔",
    criteria: "آپ کے جواب کو ان باتوں پر نمبر ملیں گے:",
    facts: "درست معلومات",
    explanation: "وضاحت",
    terms: "اہم اصطلاحات",
  },
  ar: {
    title: "كيف ستُمنح الدرجات",
    intro: "السؤال المتروك فارغًا درجته 0.",
    questions: "الأسئلة",
    marksEach: "درجات كل سؤال",
    marks: "الدرجات",
    wrongAnswer: "الإجابة الخاطئة",
    noPenalty: "لا تُخصم درجات على الإجابة الخاطئة.",
    perPair: "تحصل على درجات عن كل زوج صحيح.",
    perPairPenalty: "تُخصم الدرجات فقط إذا لم يكن أي زوج صحيحًا.",
    allPairs: "يجب أن تكون جميع الأزواج صحيحة للحصول على الدرجات.",
    sameMeaning: "تُقبل الكلمات الأخرى التي لها المعنى نفسه.",
    exactWord: "تُقبل الكلمة المطلوبة نفسها فقط.",
    modelAnswer: "تُقارن إجابتك بإجابة نموذجية، ويمكن أن تحصل على جزء من الدرجات.",
    criteria: "تُقيَّم إجابتك على أساس:",
    facts: "صحة المعلومات",
    explanation: "الشرح",
    terms: "المصطلحات الأساسية",
  },
  fa: {
    title: "چگونه نمره می‌گیرید",
    intro: "سؤالی که خالی بماند 0 نمره دارد.",
    questions: "سؤال‌ها",
    marksEach: "نمره هر سؤال",
    marks: "نمره",
    wrongAnswer: "پاسخ نادرست",
    noPenalty: "برای پاسخ نادرست نمره‌ای کم نمی‌شود.",
    perPair: "برای هر جفت درست نمره می‌گیرید.",
    perPairPenalty: "فقط اگر هیچ جفتی درست نباشد نمره کم می‌شود.",
    allPairs: "برای گرفتن نمره باید همه جفت‌ها درست باشند.",
    sameMeaning: "واژه‌های دیگر با همان معنی پذیرفته می‌شوند.",
    exactWord: "فقط خود واژه درست پذیرفته می‌شود.",
    modelAnswer: "پاسخ شما با یک پاسخ نمونه مقایسه می‌شود و می‌تواند بخشی از نمره را بگیرد.",
    criteria: "پاسخ شما بر این اساس نمره می‌گیرد:",
    facts: "درستی اطلاعات",
    explanation: "توضیح",
    terms: "اصطلاحات کلیدی",
  },
};

export const getMarkingText = (language) => TEXT[language] ?? TEXT.en;

/** The criteria that every exam language has words for. The backend has the same in `CRITERION_KEYS`. */
export const CRITERION_KEYS = ["facts", "explanation", "terms"];

/** A criterion's name: a built-in one in the given language, any other as the teacher typed it. */
export const getCriterionName = ({ key, name }, language = "en") =>
  CRITERION_KEYS.includes(key) ? getMarkingText(language)[key] : String(name ?? "");

/** What a wrong answer costs. Answers that the AI marks never lose marks. */
export function getPenalty({ questionType, negativeMarks, marking }) {
  const isMarkedByAi =
    questionType === "short_answer" || (questionType === "fill_in_the_blank" && marking?.acceptsSameMeaning !== false);
  return isMarkedByAi ? 0 : Math.abs(Number(negativeMarks) || 0);
}

/** What makes an answer right, for the types where that is not obvious. */
function getTypeNotes({ questionType, marking }, penalty, text) {
  if (questionType === "matching") {
    if (!marking?.perPair) return [text.allPairs];
    return penalty > 0 ? [text.perPair, text.perPairPenalty] : [text.perPair];
  }
  if (questionType === "fill_in_the_blank") return [marking?.acceptsSameMeaning === false ? text.exactWord : text.sameMeaning];
  if (questionType === "short_answer" && !marking?.criteria) return [text.modelAnswer];
  return [];
}

/**
 * The rules of one question or of a block of equal questions, in the exam's language.
 * `criteria` is empty unless a teacher has set them.
 */
export function describeMarking(rule, language = "en") {
  const text = getMarkingText(language);
  const penalty = getPenalty(rule);
  return {
    typeName: getReportLabels(language)[rule.questionType] ?? "",
    marks: Number(rule.positiveMarks ?? 1),
    penalty,
    notes: getTypeNotes(rule, penalty, text),
    criteria: (rule.marking?.criteria ?? []).map((criterion) => ({
      name: getCriterionName(criterion, language),
      description: criterion.description ?? "",
      weight: criterion.weight,
    })),
  };
}

/** Blocks that are marked alike, as one. */
export function mergeMarkingRules(rules) {
  const merged = new Map();
  for (const rule of Array.isArray(rules) ? rules : []) {
    const key = JSON.stringify([rule.questionType, Number(rule.positiveMarks), getPenalty(rule), rule.marking ?? null]);
    const same = merged.get(key);
    merged.set(key, { ...rule, questionCount: (same?.questionCount ?? 0) + Number(rule.questionCount ?? 0) });
  }
  return [...merged].map(([key, rule]) => ({ key, ...rule }));
}

/** A teacher's marking setting in one line, or null when the block has none. */
export function summarizeMarking({ questionType, negativeMarks, marking }) {
  if (!marking) return null;
  const { notes, criteria } = describeMarking({ questionType, negativeMarks, marking });
  if (criteria.length > 0) return `Marked on ${criteria.map(({ name, weight }) => `${name} ${weight}%`).join(", ")}`;
  const teacherNotes = {
    matching: marking.perPair ? "Marks for each correct pair" : "All pairs must be correct",
    fill_in_the_blank: marking.acceptsSameMeaning ? "Words with the same meaning are accepted" : "Only the exact word counts",
  };
  return teacherNotes[questionType] ?? notes.join(" ");
}
