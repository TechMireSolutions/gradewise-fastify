import { useState, useCallback, useEffect, useRef } from "react";
import {
  ASSESSMENT_LIMITS,
  ASSESSMENT_PRESETS,
  DRAFT_STORAGE_KEY,
  QUESTION_TYPE_META,
  createBlockForType,
  createUniqueId,
  validateAssessmentBuilder,
} from "../utils/assessmentBuilderUtils.js";

function formatNegativeMarksInput(value) {
  if (value === "" || value === null || value === undefined) {
    return "";
  }
  let str = String(value).trim();
  str = str.replace(/[^0-9.-]/g, "");
  if (str === "") return "";
  if (str === "-") return "-";

  str = str.replace(/-/g, "");
  if (str === ".") return "-0.";

  const parts = str.split(".");
  if (parts.length > 2) {
    str = parts[0] + "." + parts.slice(1).join("");
  }

  return `-${str}`;
};

function makeLinkEntry(url = "", id = null) {
  return { id: id || createUniqueId("link"), url: String(url ?? "") };
}

function makeBlockEntry(raw = {}) {
  const type = raw.questionType || raw.question_type || "multiple_choice";
  const meta = QUESTION_TYPE_META[type] || QUESTION_TYPE_META.multiple_choice;
  return {
    id: raw.id || createUniqueId("block"),
    questionType: meta.value,
    questionCount:
      raw.questionCount !== undefined
        ? raw.questionCount
        : raw.question_count !== undefined
          ? Number(raw.question_count) || meta.defaultCount
          : meta.defaultCount,
    durationPerQuestion:
      raw.durationPerQuestion !== undefined
        ? raw.durationPerQuestion
        : raw.duration_per_question !== undefined
          ? Number(raw.duration_per_question) || meta.defaultDuration
          : meta.defaultDuration,
    numOptions:
      raw.numOptions !== undefined
        ? raw.numOptions
        : raw.num_options !== undefined
          ? Number(raw.num_options) || meta.numOptions
          : meta.numOptions,
    leftCount:
      raw.leftCount !== undefined
        ? raw.leftCount
        : raw.num_first_side !== undefined
          ? Number(raw.num_first_side) || meta.leftCount
          : meta.leftCount,
    rightCount:
      raw.rightCount !== undefined
        ? raw.rightCount
        : raw.num_second_side !== undefined
          ? Number(raw.num_second_side) || meta.rightCount
          : meta.rightCount,
    positiveMarks:
      raw.positive_marks !== undefined && raw.positive_marks !== null
        ? Number(raw.positive_marks)
        : raw.positiveMarks ?? meta.defaultPositiveMarks,
    negativeMarks:
      raw.negative_marks !== undefined && raw.negative_marks !== null
        ? Number(raw.negative_marks) === 0
          ? 0
          : -Math.abs(Number(raw.negative_marks))
        : raw.negativeMarks ?? meta.defaultNegativeMarks,
  };
}

function clampInteger(raw, min, max, fallback) {
  const parsed = Number.parseInt(String(raw ?? ""), 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function isMeaningfulDraft(data, blocks, links) {
  if (String(data?.title || "").trim().length > 0) return true;
  if (String(data?.prompt || "").trim().length > 0) return true;
  if (Number(data?.maxAttempts) > 1) return true;
  if (links.some((entry) => entry.url.trim().length > 0)) return true;
  if (blocks.length > 1) return true;
  return false;
}

function readDraftFromStorage() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

function clearDraftFromStorage() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors (private mode, quota, etc.)
  }
}

export default function useAssessmentForm(initialData = null, options = {}) {
  const { enableDraft = false } = options;

  const [formState, setFormState] = useState({
    title: initialData?.title || "",
    prompt: initialData?.prompt || "",
    maxAttempts: Number(initialData?.maxAttempts ?? initialData?.max_attempts) || 1,
  });

  const [linkEntries, setLinkEntries] = useState(() => {
    const rawLinks = initialData?.externalLinks ?? initialData?.external_links;
    if (Array.isArray(rawLinks) && rawLinks.length > 0) {
      return rawLinks.map((url) => makeLinkEntry(url));
    }
    return [makeLinkEntry("")];
  });

  const [questionBlocks, setQuestionBlocks] = useState(() => {
    const rawBlocks = initialData?.questionBlocks ?? initialData?.question_blocks;
    if (Array.isArray(rawBlocks) && rawBlocks.length > 0) {
      return rawBlocks.map((b) => makeBlockEntry(b));
    }
    return [createBlockForType("multiple_choice")];
  });

  const [activePreset, setActivePreset] = useState(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [touched, setTouched] = useState({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const draftHydratedRef = useRef(false);

  // Hydrate saved create-mode draft once on mount (client-only for SSR safety)
  useEffect(() => {
    if (!enableDraft || draftHydratedRef.current) return;
    draftHydratedRef.current = true;
    const saved = readDraftFromStorage();
    if (!saved) return;

    const restoredLinks =
      Array.isArray(saved.linkEntries) && saved.linkEntries.length > 0
        ? saved.linkEntries.map((item) =>
            makeLinkEntry(typeof item === "string" ? item : item?.url || "")
          )
        : [makeLinkEntry("")];
    const restoredBlocks =
      Array.isArray(saved.questionBlocks) && saved.questionBlocks.length > 0
        ? saved.questionBlocks.slice(0, ASSESSMENT_LIMITS.MAX_BLOCKS).map((b) => makeBlockEntry(b))
        : [createBlockForType("multiple_choice")];

    const restoredForm = {
      title: String(saved.formState?.title || ""),
      prompt: String(saved.formState?.prompt || ""),
      maxAttempts: saved.formState?.maxAttempts ?? 1,
    };

    if (isMeaningfulDraft(restoredForm, restoredBlocks, restoredLinks)) {
      setFormState(restoredForm);
      setLinkEntries(restoredLinks);
      setQuestionBlocks(restoredBlocks);
      setActivePreset(saved.activePreset || null);
      setDraftRestored(true);
    }
  }, [enableDraft]);

  // Debounced draft persistence for Create mode only
  useEffect(() => {
    if (!enableDraft || !draftHydratedRef.current) return;
    const timer = setTimeout(() => {
      if (!isMeaningfulDraft(formState, questionBlocks, linkEntries)) {
        clearDraftFromStorage();
        return;
      }
      try {
        window.sessionStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            formState,
            linkEntries,
            questionBlocks,
            activePreset,
          })
        );
      } catch {
        // Ignore storage errors
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [enableDraft, formState, questionBlocks, linkEntries, activePreset]);

  const formData = {
    ...formState,
    externalLinks: linkEntries.map((entry) => entry.url),
  };

  const markTouched = useCallback((fieldId) => {
    if (!fieldId) return;
    setTouched((prev) => (prev[fieldId] ? prev : { ...prev, [fieldId]: true }));
  }, []);

  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormState((prev) => ({
      ...prev,
      [name]: value,
    }));
  }, []);

  const handleFieldBlur = useCallback(
    (name) => {
      markTouched(name);
      if (name === "maxAttempts") {
        setFormState((prev) => ({
          ...prev,
          maxAttempts: clampInteger(
            prev.maxAttempts,
            ASSESSMENT_LIMITS.MIN_ATTEMPTS,
            ASSESSMENT_LIMITS.MAX_ATTEMPTS,
            1
          ),
        }));
      }
    },
    [markTouched]
  );

  const togglePromptDirective = useCallback(
    (phrase) => {
      const target = String(phrase || "").trim();
      if (!target) return;
      setFormState((prev) => {
        const current = String(prev.prompt || "");
        if (current.includes(target)) {
          const updated = current
            .replace(target, "")
            .replace(/\n{3,}/g, "\n\n")
            .replace(/[ \t]{2,}/g, " ")
            .trim();
          return { ...prev, prompt: updated };
        }
        const trimmed = current.trim();
        return { ...prev, prompt: trimmed ? `${trimmed}\n${target}` : target };
      });
      markTouched("prompt");
    },
    [markTouched]
  );

  const handleLinkChange = useCallback((index, value) => {
    setLinkEntries((prev) =>
      prev.map((entry, i) => (i === index ? { ...entry, url: value } : entry))
    );
  }, []);

  const addExternalLink = useCallback(() => {
    setLinkEntries((prev) => {
      if (prev.length >= ASSESSMENT_LIMITS.MAX_LINKS) return prev;
      return [...prev, makeLinkEntry("")];
    });
  }, []);

  const removeExternalLink = useCallback((index) => {
    setLinkEntries((prev) => {
      if (prev.length <= 1) return [makeLinkEntry("")];
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  const handleBlockChange = useCallback((index, field, value) => {
    setActivePreset(null);
    setQuestionBlocks((prev) =>
      prev.map((block, i) => {
        if (i !== index) return block;

        if (field === "questionType" || field === "question_type") {
          const prevMeta =
            QUESTION_TYPE_META[block.questionType] || QUESTION_TYPE_META.multiple_choice;
          const nextMeta = QUESTION_TYPE_META[value] || QUESTION_TYPE_META.multiple_choice;
          const shouldSwitchDuration =
            Number(block.durationPerQuestion) === prevMeta.defaultDuration;
          return {
            ...block,
            questionType: value,
            durationPerQuestion: shouldSwitchDuration
              ? nextMeta.defaultDuration
              : block.durationPerQuestion,
          };
        }

        if (field === "questionCount" || field === "question_count") {
          return { ...block, questionCount: value === "" ? "" : value };
        }

        if (field === "durationPerQuestion" || field === "duration_per_question") {
          return { ...block, durationPerQuestion: value === "" ? "" : value };
        }

        if (field === "numOptions" || field === "num_options") {
          return { ...block, numOptions: value === "" ? "" : value };
        }

        if (
          field === "leftCount" ||
          field === "num_first_side" ||
          field === "rightCount" ||
          field === "num_second_side"
        ) {
          return { ...block, leftCount: value, rightCount: value };
        }

        if (field === "positiveMarks" || field === "positive_marks") {
          return {
            ...block,
            positiveMarks:
              value === "" || value === null
                ? ""
                : value === "-"
                  ? "-"
                  : Number.isNaN(Number(value))
                    ? block.positiveMarks
                    : value,
          };
        }

        if (field === "negativeMarks" || field === "negative_marks") {
          return { ...block, negativeMarks: formatNegativeMarksInput(value) };
        }

        return { ...block, [field]: value };
      })
    );
  }, []);

  const handleNegativeMarksBlur = useCallback(
    (index) => {
      markTouched(`negativeMarks-${index}`);
      setQuestionBlocks((prev) =>
        prev.map((block, i) => {
          if (i !== index) return block;
          const val = String(block.negativeMarks ?? "").trim();
          if (val === "" || val === "-" || val === "-." || val === "-0.") {
            return { ...block, negativeMarks: 0 };
          }
          const num = Number(val);
          if (!Number.isNaN(num)) {
            return { ...block, negativeMarks: num === 0 ? 0 : -Math.abs(num) };
          }
          return { ...block, negativeMarks: 0 };
        })
      );
    },
    [markTouched]
  );

  const handleBlockBlur = useCallback(
    (index, field) => {
      const idMap = {
        questionCount: `questionCount-${index}`,
        durationPerQuestion: `duration-${index}`,
        numOptions: `options-${index}`,
        leftCount: `left-count-${index}`,
        positiveMarks: `positiveMarks-${index}`,
        negativeMarks: `negativeMarks-${index}`,
      };
      markTouched(idMap[field] || `${field}-${index}`);

      if (field === "negativeMarks") {
        handleNegativeMarksBlur(index);
        return;
      }

      setQuestionBlocks((prev) =>
        prev.map((block, i) => {
          if (i !== index) return block;
          const meta = QUESTION_TYPE_META[block.questionType] || QUESTION_TYPE_META.multiple_choice;

          if (field === "questionCount") {
            return {
              ...block,
              questionCount: clampInteger(
                block.questionCount,
                ASSESSMENT_LIMITS.MIN_QUESTIONS,
                ASSESSMENT_LIMITS.MAX_QUESTIONS,
                meta.defaultCount
              ),
            };
          }
          if (field === "durationPerQuestion") {
            return {
              ...block,
              durationPerQuestion: clampInteger(
                block.durationPerQuestion,
                ASSESSMENT_LIMITS.MIN_DURATION,
                ASSESSMENT_LIMITS.MAX_DURATION,
                meta.defaultDuration
              ),
            };
          }
          if (field === "numOptions") {
            return {
              ...block,
              numOptions: clampInteger(
                block.numOptions,
                ASSESSMENT_LIMITS.MIN_OPTIONS,
                ASSESSMENT_LIMITS.MAX_OPTIONS,
                meta.numOptions
              ),
            };
          }
          if (field === "leftCount") {
            const pairs = clampInteger(
              block.leftCount,
              ASSESSMENT_LIMITS.MIN_PAIRS,
              ASSESSMENT_LIMITS.MAX_PAIRS,
              meta.leftCount
            );
            return { ...block, leftCount: pairs, rightCount: pairs };
          }
          if (field === "positiveMarks") {
            const num = Number(block.positiveMarks);
            const clean =
              block.positiveMarks === "" ||
              block.positiveMarks === "-" ||
              Number.isNaN(num) ||
              Math.abs(num) <= 0
                ? meta.defaultPositiveMarks
                : Math.min(ASSESSMENT_LIMITS.MAX_MARKS, Math.abs(num));
            return { ...block, positiveMarks: clean };
          }
          return block;
        })
      );
    },
    [handleNegativeMarksBlur, markTouched]
  );

  const addQuestionBlock = useCallback((type = "multiple_choice") => {
    setActivePreset(null);
    setQuestionBlocks((prev) => {
      if (prev.length >= ASSESSMENT_LIMITS.MAX_BLOCKS) return prev;
      return [...prev, createBlockForType(type)];
    });
  }, []);

  const duplicateQuestionBlock = useCallback((index) => {
    setActivePreset(null);
    setQuestionBlocks((prev) => {
      if (prev.length >= ASSESSMENT_LIMITS.MAX_BLOCKS) return prev;
      const source = prev[index];
      if (!source) return prev;
      const copy = { ...source, id: createUniqueId("block") };
      return [...prev.slice(0, index + 1), copy, ...prev.slice(index + 1)];
    });
  }, []);

  const moveQuestionBlock = useCallback((index, direction) => {
    setActivePreset(null);
    setQuestionBlocks((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
  }, []);

  const removeQuestionBlock = useCallback((index) => {
    setActivePreset(null);
    setQuestionBlocks((prev) => {
      if (prev.length <= ASSESSMENT_LIMITS.MIN_BLOCKS) return prev;
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  const applyPreset = useCallback((presetId) => {
    const preset = ASSESSMENT_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setActivePreset(preset.id);
    setQuestionBlocks(preset.blocks.map((block) => makeBlockEntry(block)));
    setFormState((prev) => ({
      ...prev,
      maxAttempts: Number(prev.maxAttempts) === 1 ? preset.maxAttempts : prev.maxAttempts,
      prompt: prev.prompt?.trim() ? prev.prompt : preset.starterPrompt,
    }));
  }, []);

  const clearDraft = useCallback(() => {
    clearDraftFromStorage();
    setDraftRestored(false);
  }, []);

  const resetForm = useCallback(() => {
    clearDraftFromStorage();
    setFormState({
      title: "",
      prompt: "",
      maxAttempts: 1,
    });
    setLinkEntries([makeLinkEntry("")]);
    setQuestionBlocks([createBlockForType("multiple_choice")]);
    setActivePreset(null);
    setDraftRestored(false);
    setTouched({});
    setHasSubmitted(false);
  }, []);

  const hydrateFromAssessment = useCallback((assessment) => {
    if (!assessment) return;

    setFormState({
      title: assessment.title || "",
      prompt: assessment.prompt || "",
      maxAttempts: Number(assessment.max_attempts ?? assessment.maxAttempts) || 1,
    });

    const rawLinks = assessment.external_links ?? assessment.externalLinks;
    if (Array.isArray(rawLinks) && rawLinks.length > 0) {
      setLinkEntries(rawLinks.map((url) => makeLinkEntry(url)));
    } else {
      setLinkEntries([makeLinkEntry("")]);
    }

    const rawBlocks = assessment.question_blocks ?? assessment.questionBlocks;
    if (Array.isArray(rawBlocks) && rawBlocks.length > 0) {
      setQuestionBlocks(rawBlocks.map((b) => makeBlockEntry(b)));
    }

    setActivePreset(null);
    setTouched({});
    setHasSubmitted(false);
  }, []);

  const getSanitizedBlocks = () => {
    return questionBlocks.map((b) => {
      const meta = QUESTION_TYPE_META[b.questionType] || QUESTION_TYPE_META.multiple_choice;
      const pos =
        b.positiveMarks === "" || b.positiveMarks === "-" || b.positiveMarks == null
          ? meta.defaultPositiveMarks
          : Math.min(ASSESSMENT_LIMITS.MAX_MARKS, Math.abs(Number(b.positiveMarks) || meta.defaultPositiveMarks));
      const neg =
        b.negativeMarks === "" ||
        b.negativeMarks === "-" ||
        b.negativeMarks === "-." ||
        b.negativeMarks === "-0." ||
        b.negativeMarks == null
          ? 0
          : Number.isNaN(Number(b.negativeMarks))
            ? 0
            : Number(b.negativeMarks) === 0
              ? 0
              : -Math.abs(Number(b.negativeMarks));

      const pairs = clampInteger(
        b.leftCount ?? b.rightCount,
        ASSESSMENT_LIMITS.MIN_PAIRS,
        ASSESSMENT_LIMITS.MAX_PAIRS,
        meta.leftCount
      );

      return {
        questionType: b.questionType,
        questionCount: clampInteger(
          b.questionCount,
          ASSESSMENT_LIMITS.MIN_QUESTIONS,
          ASSESSMENT_LIMITS.MAX_QUESTIONS,
          meta.defaultCount
        ),
        durationPerQuestion: clampInteger(
          b.durationPerQuestion,
          ASSESSMENT_LIMITS.MIN_DURATION,
          ASSESSMENT_LIMITS.MAX_DURATION,
          meta.defaultDuration
        ),
        numOptions:
          b.questionType === "multiple_choice"
            ? clampInteger(
                b.numOptions,
                ASSESSMENT_LIMITS.MIN_OPTIONS,
                ASSESSMENT_LIMITS.MAX_OPTIONS,
                meta.numOptions
              )
            : 4,
        leftCount: b.questionType === "matching" ? pairs : 3,
        rightCount: b.questionType === "matching" ? pairs : 4,
        positiveMarks: pos,
        negativeMarks: neg,
      };
    });
  };

  const validation = validateAssessmentBuilder(formData, questionBlocks);
  const visibleErrors = {};
  for (const [key, message] of Object.entries(validation.errors)) {
    if (hasSubmitted || touched[key]) {
      visibleErrors[key] = message;
    }
  }

  const validateForSubmit = () => {
    setHasSubmitted(true);
    const result = validateAssessmentBuilder(formData, questionBlocks);
    if (!result.valid && result.firstErrorId && typeof document !== "undefined") {
      const target = document.getElementById(result.firstErrorId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.focus({ preventScroll: true });
      }
    }
    return result;
  };

  return {
    formData,
    setFormData: setFormState,
    linkEntries,
    handleInputChange,
    handleFieldBlur,
    togglePromptDirective,
    handleLinkChange,
    addExternalLink,
    removeExternalLink,
    questionBlocks,
    setQuestionBlocks,
    handleBlockChange,
    handleBlockBlur,
    addQuestionBlock,
    duplicateQuestionBlock,
    moveQuestionBlock,
    removeQuestionBlock,
    activePreset,
    applyPreset,
    draftRestored,
    clearDraft,
    resetForm,
    hydrateFromAssessment,
    getSanitizedBlocks,
    visibleErrors,
    allErrors: validation.errors,
    firstErrorId: validation.firstErrorId,
    hasSubmitted,
    markTouched,
    validateForSubmit,
  };
}
