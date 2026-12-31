import { useState, useCallback } from "react";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import {
  ASSESSMENT_PRESETS,
  createBlockForType,
  validateAssessmentBuilder,
} from "../utils/assessmentBuilderUtils.js";
import {
  clampInteger,
  makeBlockEntry,
  makeLinkEntry,
  toBlockPayload,
} from "../utils/assessmentFormValues.js";
import useAssessmentDraft from "./useAssessmentDraft.js";
import useQuestionBlocks from "./useQuestionBlocks.js";

const EMPTY_FORM = { title: "", prompt: "", maxAttempts: 1 };

/** Form values from a stored draft, which may be incomplete or from an older version. */
function parseDraft(saved) {
  const links = Array.isArray(saved.linkEntries) ? saved.linkEntries : [];
  const blocks = Array.isArray(saved.questionBlocks) ? saved.questionBlocks : [];
  return {
    formState: {
      title: String(saved.formState?.title || ""),
      prompt: String(saved.formState?.prompt || ""),
      maxAttempts: saved.formState?.maxAttempts ?? 1,
    },
    linkEntries:
      links.length > 0
        ? links.map((item) => makeLinkEntry(typeof item === "string" ? item : item?.url || ""))
        : [makeLinkEntry()],
    questionBlocks:
      blocks.length > 0
        ? blocks.slice(0, ASSESSMENT_LIMITS.MAX_BLOCKS).map((block) => makeBlockEntry(block))
        : [createBlockForType("multiple_choice")],
    activePreset: saved.activePreset || null,
  };
}

/** The cleaned-up values to validate and send. */
function toSubmission(formState, linkEntries, questionBlocks) {
  return {
    title: formState.title.trim(),
    prompt: formState.prompt.trim(),
    language: "en",
    maxAttempts: Number(formState.maxAttempts) || 1,
    externalLinks: linkEntries.map((link) => link.url.trim()).filter(Boolean),
    questionBlocks: questionBlocks.map(toBlockPayload),
  };
}

export default function useAssessmentForm({ enableDraft = false } = {}) {
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [linkEntries, setLinkEntries] = useState(() => [makeLinkEntry()]);
  const [savedVersion, setSavedVersion] = useState(null);
  const [touched, setTouched] = useState({});
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const markTouched = useCallback((fieldId) => {
    if (!fieldId) return;
    setTouched((prev) => (prev[fieldId] ? prev : { ...prev, [fieldId]: true }));
  }, []);

  const {
    questionBlocks,
    activePreset,
    replaceBlocks,
    changeBlock,
    settleBlock,
    addBlock,
    duplicateBlock,
    moveBlock,
    removeBlock,
  } = useQuestionBlocks({ markTouched });

  const { draftRestored, clearDraft } = useAssessmentDraft({
    enabled: enableDraft,
    values: { formState, linkEntries, questionBlocks, activePreset },
    parseDraft,
    onRestore: (draft) => {
      setFormState(draft.formState);
      setLinkEntries(draft.linkEntries);
      replaceBlocks(draft.questionBlocks, draft.activePreset);
    },
  });

  const formData = {
    ...formState,
    externalLinks: linkEntries.map((entry) => entry.url),
  };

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
      return [...prev, makeLinkEntry()];
    });
  }, []);

  const removeExternalLink = useCallback((index) => {
    setLinkEntries((prev) => {
      if (prev.length <= 1) return [makeLinkEntry()];
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  const applyPreset = useCallback((presetId) => {
    const preset = ASSESSMENT_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    replaceBlocks(preset.blocks.map((block) => makeBlockEntry(block)), preset.id);
    setFormState((prev) => ({
      ...prev,
      maxAttempts: Number(prev.maxAttempts) === 1 ? preset.maxAttempts : prev.maxAttempts,
      prompt: prev.prompt?.trim() ? prev.prompt : preset.starterPrompt,
    }));
  }, [replaceBlocks]);

  const resetForm = useCallback(() => {
    clearDraft();
    setFormState(EMPTY_FORM);
    setLinkEntries([makeLinkEntry()]);
    replaceBlocks([createBlockForType("multiple_choice")]);
    setTouched({});
    setHasSubmitted(false);
  }, [clearDraft, replaceBlocks]);

  const hydrateFromAssessment = useCallback((assessment) => {
    if (!assessment) return;

    const form = {
      title: assessment.title || "",
      prompt: assessment.prompt || "",
      maxAttempts: Number(assessment.max_attempts ?? assessment.maxAttempts) || 1,
    };
    const rawLinks = assessment.external_links ?? assessment.externalLinks;
    const links =
      Array.isArray(rawLinks) && rawLinks.length > 0 ? rawLinks.map((url) => makeLinkEntry(url)) : [makeLinkEntry()];
    const rawBlocks = assessment.question_blocks ?? assessment.questionBlocks;
    const blocks =
      Array.isArray(rawBlocks) && rawBlocks.length > 0
        ? rawBlocks.map((block) => makeBlockEntry(block))
        : [createBlockForType("multiple_choice")];

    setFormState(form);
    setLinkEntries(links);
    replaceBlocks(blocks);
    setSavedVersion(JSON.stringify(toSubmission(form, links, blocks)));
    setTouched({});
    setHasSubmitted(false);
  }, [replaceBlocks]);

  const getSubmission = () => toSubmission(formState, linkEntries, questionBlocks);

  /** Whether a loaded assessment has edits that are not saved yet. */
  const isDirty = savedVersion !== null && JSON.stringify(getSubmission()) !== savedVersion;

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
    activePreset,
    applyPreset,
    draftRestored,
    clearDraft,
    resetForm,
    hydrateFromAssessment,
    isDirty,
    getSubmission,
    validateForSubmit,
    /** Everything `AssessmentFormSections` needs to draw and edit the fields. */
    sectionProps: {
      formData,
      linkEntries,
      questionBlocks,
      errors: visibleErrors,
      hasSubmitted,
      onInputChange: handleInputChange,
      onFieldBlur: handleFieldBlur,
      onToggleDirective: togglePromptDirective,
      onLinkChange: handleLinkChange,
      onAddLink: addExternalLink,
      onRemoveLink: removeExternalLink,
      onBlockChange: changeBlock,
      onBlockBlur: settleBlock,
      onAddBlock: addBlock,
      onDuplicateBlock: duplicateBlock,
      onMoveBlock: moveBlock,
      onRemoveBlock: removeBlock,
    },
  };
}
