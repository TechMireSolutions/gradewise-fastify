/** Prompts for generating a block of questions or a whole paper in one call. */
import { LANGUAGE_NAMES } from "../../constants/languages.js";
import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";
import { PROMPT_LANG_PACKS, normalizeLang, MULTILANGUAGE_PROMPTS } from "./prompt-languages.js";

export interface QuestionBlockLike {
  id?: number | null;
  questionType: string;
  questionCount: number;
  durationPerQuestion?: number | null;
  numOptions?: number | null;
  leftCount?: number | null;
  rightCount?: number | null;
  positiveMarks?: string | number | null;
  negativeMarks?: string | number | null;
  instructions?: string | null;
  difficulty?: string | null;
  pageFrom?: number | null;
  pageTo?: number | null;
}

const DIFFICULTY_GUIDANCE: Record<string, string> = {
  easy: "easy: recall and basic understanding.",
  medium: "medium: understanding and direct application.",
  hard: "hard: analysis, multi-step reasoning and less obvious applications.",
  mixed: "mixed: spread evenly from easy at the first of these questions to hard at the last.",
};

/** Follows any block guidance once per prompt, so that the reply can still be read. */
export const BLOCK_GUIDANCE_RULE =
  "This guidance adds to the general instructor instructions and wins where they disagree, but only for the questions it names. It never changes the question type, the number of questions, the language or the JSON format.";

/** What the instructor asks of this block alone, or "" when there is nothing. */
export function describeBlockGuidance(block: QuestionBlockLike): string {
  const difficulty = DIFFICULTY_GUIDANCE[block.difficulty ?? ""];
  const instructions = block.instructions?.trim();
  return [
    // One question cannot be a mix.
    difficulty && !(block.difficulty === "mixed" && block.questionCount === 1) && `Difficulty ${difficulty}`,
    instructions && `Instructions: "${instructions}"`,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Context is already budgeted by gatherAssessmentContext (page text + extra
 * sources + page plan), so prompts must not cut it further: truncating would
 * drop the pages assigned to the last questions.
 */
const MAX_CONTEXT_CHARS = 64_000;

export function getQuestionTypeDetail(
  langPack: (typeof PROMPT_LANG_PACKS)[keyof typeof PROMPT_LANG_PACKS],
  qType: string,
  opts?: number | null,
  left?: number | null,
  right?: number | null
): { name: string; detail: string; rule: string } {
  if (qType === "multiple_choice") {
    const t = langPack.questionTypes.multiple_choice;
    return { name: t.name, detail: t.detail(opts ?? QUESTION_BLOCK_DEFAULTS.numOptions), rule: t.rule };
  }
  if (qType === "matching") {
    const t = langPack.questionTypes.matching;
    const pairCount = Math.max(2, left ?? right ?? 4);
    return { name: t.name, detail: t.detail(pairCount, pairCount), rule: t.rule };
  }
  if (qType === "true_false") {
    const t = langPack.questionTypes.true_false;
    return { name: t.name, detail: t.detail(), rule: t.rule };
  }
  if (qType === "short_answer") {
    const t = langPack.questionTypes.short_answer;
    return { name: t.name, detail: t.detail(), rule: t.rule };
  }
  if (qType === "fill_in_the_blank") {
    const t = langPack.questionTypes.fill_in_the_blank;
    return { name: t.name, detail: t.detail(), rule: t.rule };
  }
  const fallback = langPack.questionTypes.multiple_choice;
  return { name: qType, detail: fallback.detail(opts ?? QUESTION_BLOCK_DEFAULTS.numOptions), rule: fallback.rule };
}

export function buildBlockPrompt(
  block: QuestionBlockLike,
  instructorPrompt: string,
  context: string,
  languageCodeOrLabel: string,
  targetLangLabel?: string,
  maxContextChars = MAX_CONTEXT_CHARS
): string {
  const normLang = normalizeLang(languageCodeOrLabel);
  const langPack = PROMPT_LANG_PACKS[normLang] || PROMPT_LANG_PACKS.en;
  const langLabel = targetLangLabel || LANGUAGE_NAMES[normLang === "all" ? "en" : normLang];

  const { name: typeName, detail } = getQuestionTypeDetail(
    langPack,
    block.questionType,
    block.numOptions,
    block.leftCount,
    block.rightCount
  );

  const localizedInstruction = normLang === "all"
    ? `Generate exactly ${block.questionCount} ${typeName} (${block.questionType}) ${detail} covering all 4 languages: English, Urdu (اردو), Arabic (العربية), and Persian (فارسی).\nEvery question text, option choice, and answer MUST be translated into all 4 languages. Do not include raw URLs, tracking code, or HTML artifacts.`
    : normLang === "ur"
    ? `اردو زبان میں نوعیت "${typeName}" (${block.questionType}) کے بالکل ${block.questionCount} سوالات تیار کریں۔\nتمام سوالات کا متن، ممکنہ اختیارات اور جوابات لازماً اور صرف اردو زبان میں تحریر کریں۔ اگر حوالہ جاتی مواد کسی اور زبان میں ہو تو اس کا اردو میں ترجمہ کر کے سوالات بنائیں۔ کسی بھی قسم کا غیر متعلقہ ویب کوڈ یا HTML ٹیگز شامل نہ کریں۔`
    : normLang === "ar"
    ? `قم بإنشاء عدد ${block.questionCount} من أسئلة نوع "${typeName}" (${block.questionType}) باللغة العربية الفصحى.\nيجب صياغة جميع نصوص الأسئلة والخيارات والإجابات باللغة العربية الفصحى حصراً. إذا كانت المراجع بأي لغة أخرى، قم بترجمتها واستيعابها في الأسئلة. تجنب أي وسوم HTML أو أكواد تتبع تقنية.`
    : normLang === "fa"
    ? `تعداد ${block.questionCount} سوال از نوع "${typeName}" (${block.questionType}) به زبان فارسی تدوین نمایید.\nتمامی متون سوالات، گزینه‌ها و پاسخ‌ها باید منحصراً و کاملاً به زبان فارسی نگارش شوند. اگر منابع به زبان دیگری هستند، مفاهیم علمی را درک کرده و سوالات را به فارسی تدوین کنید. از درج کدهای وب یا برچسب‌های نامربوط خودداری نمایید.`
    : `Generate exactly ${block.questionCount} ${typeName} (${block.questionType}) ${detail} in ${langLabel}.\nAll question text, options, and answers MUST be composed strictly in ${langLabel}. If reference material or links are in another language, translate and adapt the concepts into ${langLabel}. Do not include raw URLs, tracking code, or HTML artifacts.`;

  const matchingSchema = normLang === "all"
    ? `    "left_items": ["Term 1", "Term 2", "Term 3", "Term 4"],
    "right_items": ["Definition of Term 1", "Definition of Term 2", "Definition of Term 3", "Definition of Term 4"],
    "correct_answer": "{\\"Term 1\\": \\"Definition of Term 1\\", ...}",
    "translations": {
      "ur": { "question_text": "...", "left_items": ["..."], "right_items": ["..."], "correct_answer": "..." },
      "en": { "question_text": "...", "left_items": ["..."], "right_items": ["..."], "correct_answer": "..." },
      "ar": { "question_text": "...", "left_items": ["..."], "right_items": ["..."], "correct_answer": "..." },
      "fa": { "question_text": "...", "left_items": ["..."], "right_items": ["..."], "correct_answer": "..." }
    },`
    : `    "left_items": ["Term 1", "Term 2", "Term 3", "Term 4"],
    "right_items": ["Definition of Term 1", "Definition of Term 2", "Definition of Term 3", "Definition of Term 4"],
    "correct_answer": "{\\"Term 1\\": \\"Definition of Term 1\\", ...}",`;

  const guidance = describeBlockGuidance(block);

  return `${localizedInstruction}

${instructorPrompt ? `${langPack.metadataLabels.instructions} "${instructorPrompt}"\n` : ""}${guidance ? `Guidance for these questions: ${guidance}\n${BLOCK_GUIDANCE_RULE}\n` : ""}${context ? `${langPack.metadataLabels.context}\n${context.substring(0, maxContextChars)}\n` : ""}
${langPack.schemaHeader}
[
  {
${[
  `    "question_text": "${langPack.schemaQuestion}",`,
  `    "question_type": "${block.questionType}",`,
  `${block.questionType === "multiple_choice" ? `    "options": ${langPack.schemaOptions},\n    "correct_answer": ${langPack.schemaCorrectAnswer},` : ""}${block.questionType === "true_false" ? `    "options": ${normLang === "ur" ? '["درست", "غلط"]' : normLang === "ar" ? '["صواب", "خطأ"]' : normLang === "fa" ? '["صحیح", "غلط"]' : '["True", "False"]'},\n    "correct_answer": ${normLang === "ur" ? '"درست"' : normLang === "ar" ? '"صواب"' : normLang === "fa" ? '"صحیح"' : '"True"'},` : ""}${block.questionType === "short_answer" ? `    "correct_answer": ${langPack.schemaCorrectAnswer},\n    "referenceAnswer": ${langPack.schemaCorrectAnswer},\n    "rubricPoints": ["<concise criterion with points, e.g. Mentions Y (1 pt)>", "<concise criterion with points>"],` : ""}${block.questionType === "fill_in_the_blank" ? `    "correct_answer": ${langPack.schemaCorrectAnswer},\n    "referenceAnswer": ${langPack.schemaCorrectAnswer},\n    "rubricPoints": ["<concise criterion with points, e.g. Mentions Y (1 pt)>", "<concise criterion with points>"],` : ""}${block.questionType === "matching" ? matchingSchema : ""}`,
].join("\n").replace(/,\s*$/, "")}
  }
]

${langPack.ruleJsonOnly}`;
}

// ─── Unified Prompting Pipeline ───────────────────────────────────────────────

export function buildUnifiedAssignmentPrompt(
  blocks: QuestionBlockLike[],
  instructorPrompt: string,
  context: string,
  languageCode: string,
  languageLabel: string,
  title = "Assignment",
  maxContextChars = MAX_CONTEXT_CHARS
): string {
  const normLang = normalizeLang(languageCode);
  const langPack = PROMPT_LANG_PACKS[normLang] || PROMPT_LANG_PACKS.en;
  const baseInstruction = MULTILANGUAGE_PROMPTS[normLang] || MULTILANGUAGE_PROMPTS.en;

  const blockDescriptions = blocks.map((b, idx) => {
    const pMarks = Math.abs(Number(b.positiveMarks ?? QUESTION_BLOCK_DEFAULTS.positiveMarks));
    const nMarks = Math.abs(Number(b.negativeMarks ?? QUESTION_BLOCK_DEFAULTS.negativeMarks));
    const dur = b.durationPerQuestion ?? QUESTION_BLOCK_DEFAULTS.durationPerQuestion;
    const { name: typeName, detail } = getQuestionTypeDetail(
      langPack,
      b.questionType,
      b.numOptions,
      b.leftCount,
      b.rightCount
    );

    const line = langPack.sectionLine(idx + 1, b.questionCount, typeName, detail, pMarks, nMarks, dur);
    const guidance = describeBlockGuidance(b);
    return guidance ? `${line}\n  Guidance for section ${idx + 1} only: ${guidance}` : line;
  }).join("\n");
  const guidanceRule = blocks.some(describeBlockGuidance) ? `\n${BLOCK_GUIDANCE_RULE}` : "";

  const totalQuestions = blocks.reduce((sum, b) => sum + (b.questionCount || 0), 0);

  // Compile active rules for present question types
  const presentTypes = new Set(blocks.map((b) => b.questionType));
  const activeTypeRules: string[] = [];
  let ruleIdx = 2;

  (["multiple_choice", "true_false", "matching", "short_answer", "fill_in_the_blank"] as const).forEach((t) => {
    if (presentTypes.has(t)) {
      const typeInfo = langPack.questionTypes[t];
      if (typeInfo) {
        activeTypeRules.push(`${ruleIdx}. ${typeInfo.rule}`);
        ruleIdx++;
      }
    }
  });

  const allRulesText = [
    langPack.ruleOrder,
    ...activeTypeRules,
    `${ruleIdx}. ${langPack.ruleJsonOnly.replace(/^\d+\.\s*/, "")}`,
  ].join("\n");

  return `${baseInstruction}

${normLang === "all" ? "Target Languages (in this order): 1) Urdu / اردو (ur), 2) English (en), 3) Arabic / العربية (ar), 4) Persian / فارسی (fa).\nProvide every question, option, correct answer, reference answer, and rubric point in this exact order: Urdu first, then English, then Arabic, then Persian. Follow this order consistently." : normLang === "ur" ? "ہدف زبان: اردو (Urdu / ur)۔ تمام سوالات، آپشنز، ماڈل جوابات اور تفاصیل مکمل طور پر اردو میں ہوں گے۔" : normLang === "ar" ? "اللغة المستهدفة: العربية (Arabic / ar). يجب كتابة جميع الأسئلة والخيارات والإجابات باللغة العربية الفصحى." : normLang === "fa" ? "زبان هدف: فارسی (Persian / fa). تمامی صورت سوالات، گزینه‌ها و پاسخ‌ها منحصراً به زبان فارسی خواهند بود." : `Target Language: ${languageLabel} (${normLang}). All question text, options, and explanations MUST be written in ${languageLabel}.`}

${langPack.directive}

${langPack.metadataLabels.title} "${title}"
${instructorPrompt ? `${langPack.metadataLabels.instructions} "${instructorPrompt}"\n` : ""}${context ? `${langPack.metadataLabels.context}\n${context.substring(0, maxContextChars)}\n` : ""}
${langPack.reqHeader}
${langPack.totalQ(totalQuestions)}
${blockDescriptions}${guidanceRule}

${langPack.schemaHeader}
{
  "questions": [
    {
      "question_order": 1,
      "question_type": "multiple_choice",
      "question_text": "${langPack.schemaQuestion}",
      "options": ${langPack.schemaOptions},
      "correct_answer": ${langPack.schemaCorrectAnswer},
      "referenceAnswer": ${langPack.schemaCorrectAnswer},
      "rubricPoints": ["<concise criterion with points, e.g. Mentions Y (1 pt)>", "<concise criterion with points>"]${normLang === "all" ? `,
      "translations": {
        "ur": {
          "question_text": "سوال کا متن اردو میں",
          "options": ["آپشن الف", "آپشن ب", "آپشن ج", "آپشن د"],
          "correct_answer": "آپشن الف"
        },
        "en": {
          "question_text": "Question text in English",
          "options": ["Option A", "Option B", "Option C", "Option D"],
          "correct_answer": "Option A"
        },
        "ar": {
          "question_text": "نص السؤال بالعربية",
          "options": ["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"],
          "correct_answer": "الخيار الأول"
        },
        "fa": {
          "question_text": "متن سوال به زبان فارسی",
          "options": ["گزینه اول", "گزینه دوم", "گزینه سوم", "گزینه چهارم"],
          "correct_answer": "گزینه اول"
        }
      }` : ""}
    }
  ]
}

${langPack.rulesHeader}
${allRulesText}`;
}
