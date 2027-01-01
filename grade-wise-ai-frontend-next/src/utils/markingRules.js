import { findQuestionType } from "../config/questionTypes/index.js";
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
    extraItems: "Column B has more items than you need.",
    eachBlank: "Each blank is worth an equal share of the marks.",
    blankPenalty: "Marks are taken only if no blank is right.",
    wordBank: "Choose from the words given. Not every word is needed.",
    eachChoice: "Each right choice adds marks, and each wrong choice takes some away again.",
    choicePenalty: "Marks are taken only if no choice is right.",
    allChoices: "Choose every right answer and no wrong one to get the marks.",
    eachStep: "You get marks for each item that is directly followed by the right one.",
    stepPenalty: "Marks are taken only if no item is followed by the right one.",
    wholeOrder: "The whole order must be right to get the marks.",
    eachItem: "You get marks for each item in the right group.",
    itemPenalty: "Marks are taken only if no item is in the right group.",
    allItems: "Every item must be in the right group to get the marks.",
    exactNumber: "Only the exact number counts.",
    withinMargin: "Numbers within {margin} of the answer are accepted.",
    sameMeaning: "Other words with the same meaning are accepted.",
    exactWord: "Only the exact word counts. Capital letters do not matter.",
    modelAnswer: "Your answer is compared with a model answer, and can get part of the marks.",
    wordLimit: "Only the first {count} words of your answer are marked.",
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
    extraItems: "کالم ب میں ضرورت سے زیادہ آئٹمز ہیں۔",
    eachBlank: "ہر خالی جگہ کے نمبر برابر ہیں۔",
    blankPenalty: "نمبر صرف اس وقت کاٹے جائیں گے جب کوئی خالی جگہ درست نہ ہو۔",
    wordBank: "دیے گئے الفاظ میں سے چنیں۔ ہر لفظ کی ضرورت نہیں۔",
    eachChoice: "ہر درست انتخاب سے نمبر بڑھتے ہیں، اور ہر غلط انتخاب سے کچھ نمبر واپس کم ہو جاتے ہیں۔",
    choicePenalty: "نمبر صرف اس وقت کاٹے جائیں گے جب کوئی انتخاب درست نہ ہو۔",
    allChoices: "نمبر حاصل کرنے کے لیے تمام درست جواب چنیں اور کوئی غلط جواب نہ چنیں۔",
    eachStep: "ہر اس چیز کے نمبر ملیں گے جس کے فوراً بعد درست چیز ہو۔",
    stepPenalty: "نمبر صرف اس وقت کاٹے جائیں گے جب کسی چیز کے بعد درست چیز نہ ہو۔",
    wholeOrder: "نمبر حاصل کرنے کے لیے پوری ترتیب درست ہونا ضروری ہے۔",
    eachItem: "درست گروہ میں رکھی گئی ہر چیز کے نمبر ملیں گے۔",
    itemPenalty: "نمبر صرف اس وقت کاٹے جائیں گے جب کوئی چیز درست گروہ میں نہ ہو۔",
    allItems: "نمبر حاصل کرنے کے لیے ہر چیز درست گروہ میں ہونا ضروری ہے۔",
    exactNumber: "صرف بالکل درست عدد مانا جائے گا۔",
    withinMargin: "درست جواب سے {margin} تک کا فرق قبول ہے۔",
    sameMeaning: "اسی معنی کے دوسرے الفاظ بھی قبول کیے جائیں گے۔",
    exactWord: "صرف بالکل وہی لفظ درست مانا جائے گا۔",
    modelAnswer: "آپ کے جواب کا موازنہ نمونے کے جواب سے کیا جائے گا، اور جزوی نمبر بھی مل سکتے ہیں۔",
    wordLimit: "آپ کے جواب کے صرف پہلے {count} الفاظ پر نمبر ملیں گے۔",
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
    extraItems: "في العمود ب عناصر أكثر مما تحتاج.",
    eachBlank: "لكل فراغ نصيب متساوٍ من الدرجات.",
    blankPenalty: "تُخصم الدرجات فقط إذا لم يكن أي فراغ صحيحًا.",
    wordBank: "اختر من الكلمات المعطاة. لن تحتاج إلى كل الكلمات.",
    eachChoice: "كل اختيار صحيح يزيد الدرجات، وكل اختيار خاطئ يُنقص بعضها.",
    choicePenalty: "تُخصم الدرجات فقط إذا لم يكن أي اختيار صحيحًا.",
    allChoices: "اختر كل الإجابات الصحيحة دون أي إجابة خاطئة للحصول على الدرجات.",
    eachStep: "تحصل على درجات عن كل عنصر يليه مباشرة العنصر الصحيح.",
    stepPenalty: "تُخصم الدرجات فقط إذا لم يلِ أيَّ عنصر العنصرُ الصحيح.",
    wholeOrder: "يجب أن يكون الترتيب كله صحيحًا للحصول على الدرجات.",
    eachItem: "تحصل على درجات عن كل عنصر في المجموعة الصحيحة.",
    itemPenalty: "تُخصم الدرجات فقط إذا لم يكن أي عنصر في المجموعة الصحيحة.",
    allItems: "يجب أن يكون كل عنصر في المجموعة الصحيحة للحصول على الدرجات.",
    exactNumber: "يُقبل العدد الدقيق فقط.",
    withinMargin: "تُقبل الأعداد التي تختلف عن الإجابة بمقدار {margin} على الأكثر.",
    sameMeaning: "تُقبل الكلمات الأخرى التي لها المعنى نفسه.",
    exactWord: "تُقبل الكلمة المطلوبة نفسها فقط.",
    modelAnswer: "تُقارن إجابتك بإجابة نموذجية، ويمكن أن تحصل على جزء من الدرجات.",
    wordLimit: "تُقيَّم أول {count} كلمة فقط من إجابتك.",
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
    extraItems: "ستون ب بیشتر از نیاز شما مورد دارد.",
    eachBlank: "سهم همه جاهای خالی از نمره برابر است.",
    blankPenalty: "فقط اگر هیچ جای خالی درست نباشد نمره کم می‌شود.",
    wordBank: "از واژه‌های داده‌شده انتخاب کنید. به همه واژه‌ها نیاز نیست.",
    eachChoice: "هر انتخاب درست نمره را بیشتر و هر انتخاب نادرست آن را کمتر می‌کند.",
    choicePenalty: "فقط اگر هیچ انتخابی درست نباشد نمره کم می‌شود.",
    allChoices: "برای گرفتن نمره همه پاسخ‌های درست را انتخاب کنید و هیچ پاسخ نادرستی را انتخاب نکنید.",
    eachStep: "برای هر موردی که درست پس از آن مورد بعدی درست آمده باشد نمره می‌گیرید.",
    stepPenalty: "فقط اگر پس از هیچ موردی مورد درست نیامده باشد نمره کم می‌شود.",
    wholeOrder: "برای گرفتن نمره باید همه ترتیب درست باشد.",
    eachItem: "برای هر مورد در گروه درست نمره می‌گیرید.",
    itemPenalty: "فقط اگر هیچ موردی در گروه درست نباشد نمره کم می‌شود.",
    allItems: "برای گرفتن نمره باید همه موارد در گروه درست باشند.",
    exactNumber: "فقط عدد دقیق پذیرفته می‌شود.",
    withinMargin: "عددهایی با اختلاف حداکثر {margin} از پاسخ پذیرفته می‌شوند.",
    sameMeaning: "واژه‌های دیگر با همان معنی پذیرفته می‌شوند.",
    exactWord: "فقط خود واژه درست پذیرفته می‌شود.",
    modelAnswer: "پاسخ شما با یک پاسخ نمونه مقایسه می‌شود و می‌تواند بخشی از نمره را بگیرد.",
    wordLimit: "فقط {count} واژه اول پاسخ شما نمره می‌گیرد.",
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
export function getPenalty(rule) {
  return findQuestionType(rule.questionType)?.isMarkedByAi?.(rule) ? 0 : Math.abs(Number(rule.negativeMarks) || 0);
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
    notes: findQuestionType(rule.questionType)?.getNotes?.(rule, penalty, text) ?? [],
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
    const { penalty, notes } = describeMarking(rule);
    const key = JSON.stringify([rule.questionType, Number(rule.positiveMarks), penalty, rule.marking ?? null, notes]);
    const same = merged.get(key);
    merged.set(key, { ...rule, questionCount: (same?.questionCount ?? 0) + Number(rule.questionCount ?? 0) });
  }
  return [...merged].map(([key, rule]) => ({ key, ...rule }));
}

/** A teacher's marking setting in one line, or null when the block has none. */
export function summarizeMarking(rule) {
  const { questionType, marking } = rule;
  if (!marking) return null;
  const { notes, criteria } = describeMarking(rule);
  if (criteria.length > 0) return `Marked on ${criteria.map(({ name, weight }) => `${name} ${weight}%`).join(", ")}`;
  const { setting, summarize, applies } = findQuestionType(questionType)?.marking ?? {};
  if (applies?.(rule) === false) return notes.join(" ");
  return summarize?.(marking[setting]) ?? notes.join(" ");
}
