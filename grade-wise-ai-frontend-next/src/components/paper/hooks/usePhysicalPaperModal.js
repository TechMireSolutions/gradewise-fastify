"use client";

import { useState, useEffect, useRef } from "react";
import { sanitizeFileName } from "@/utils/paperUtils.js";
import { LANGUAGE_OPTIONS, getTranslation, isRTLLanguage, isQuranicLanguage } from "@/utils/translations.js";
import useAssessmentStore from "@/features/assessments/store.js";
import {
  STORAGE_KEY,
  sanitizeTimeValue,
  INITIAL_FORM,
  PERSISTED_KEYS,
  INITIAL_NOTIFY,
  INITIAL_ISSUE,
  calculatePaperDefaults,
  normalizeLoadedQuestions,
  buildFallbackQuestions,
  sanitizeSubmittedQuestions,
} from "../paperModalHelpers.js";

function updateSavedSettings(updates) {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const current = stored ? JSON.parse(stored) : {};
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...updates }));
  } catch {
    // Ignore localStorage write failures
  }
}

export default function usePhysicalPaperModal({
  isOpen,
  onClose,
  assessmentId,
  assessmentTitle,
  assessment,
}) {
  const [step, setStep] = useState("language"); // "language" | "form" | "edit-questions"
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [notify, setNotify] = useState(INITIAL_NOTIFY);
  const [issueAlert, setIssueAlert] = useState(INITIAL_ISSUE);
  const [customQuestions, setCustomQuestions] = useState(null);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  const hasInitializedRef = useRef(false);
  const userModifiedMarksRef = useRef(false);

  const {
    generatePhysicalPaper,
    getAssessmentById,
    fetchPreviewQuestions,
    currentAssessment,
  } = useAssessmentStore();

  const t = (key) => getTranslation(selectedLanguage, key);
  const isRTL = isRTLLanguage(selectedLanguage);
  const isQuranic = isQuranicLanguage(selectedLanguage);

  useEffect(() => {
    if (!isOpen || !assessmentId) return;
    if (!assessment?.question_blocks?.length) {
      if (typeof getAssessmentById === "function") {
        getAssessmentById(assessmentId).catch((err) => {
          console.warn("[PhysicalPaperModal] Failed to fetch assessment details:", err);
        });
      }
    }
  }, [isOpen, assessmentId, assessment, getAssessmentById]);

  const targetAssessment =
    assessment?.question_blocks?.length
      ? assessment
      : currentAssessment?.id === Number(assessmentId) && currentAssessment?.question_blocks?.length
      ? currentAssessment
      : assessment;

  const { derivedMarks, calculatedTotalMarks, calculatedDurationStr } =
    calculatePaperDefaults(targetAssessment);

  useEffect(() => {
    if (!isOpen) {
      hasInitializedRef.current = false;
      userModifiedMarksRef.current = false;
      return;
    }

    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    let saved = {};
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) saved = JSON.parse(stored);
    } catch {
      saved = {};
    }

    const todayDate = new Date().toISOString().split("T")[0];
    const initialMarks =
      saved.totalMarks || (derivedMarks > 0 ? String(derivedMarks) : "100");
    const initialTime = sanitizeTimeValue(saved.paperTime);
    const initialDuration = saved.paperDuration || calculatedDurationStr || "1 Hour 30 Mins";

    const assessmentLang = (assessment?.language || "").toLowerCase();
    if (LANGUAGE_OPTIONS.some((opt) => opt.value === assessmentLang)) {
      setSelectedLanguage(assessmentLang);
    }

    setForm({
      instituteName: saved.instituteName || "",
      teacherName: saved.teacherName || "",
      subjectName: assessmentTitle || assessment?.title || saved.subjectName || "",
      paperDate: todayDate,
      paperTime: initialTime,
      paperDuration: initialDuration,
      totalMarks: initialMarks,
      notes: "",
      pageSize: saved.pageSize || "A4",
      headerFontSize: saved.headerFontSize ? Number(saved.headerFontSize) : 18,
      questionFontSize: saved.questionFontSize ? Number(saved.questionFontSize) : 10,
      optionFontSize: saved.optionFontSize ? Number(saved.optionFontSize) : 9,
      includeAnswerKey: saved.includeAnswerKey ?? true,
      includeStudentInfo: saved.includeStudentInfo ?? true,
      groupBySection: saved.groupBySection ?? true,
      showMarksPerQuestion: saved.showMarksPerQuestion ?? true,
      showPageNumbers: saved.showPageNumbers ?? true,
      shuffleQuestions: saved.shuffleQuestions ?? false,
      shuffleOptions: saved.shuffleOptions ?? false,
      shortAnswerLines: saved.shortAnswerLines !== undefined ? Number(saved.shortAnswerLines) : 2,
    });
  }, [isOpen, assessmentTitle, assessment, derivedMarks, calculatedDurationStr]);

  useEffect(() => {
    if (!isOpen || userModifiedMarksRef.current) return;
    if (derivedMarks > 0) {
      setForm((prev) => ({
        ...prev,
        totalMarks: String(derivedMarks),
        paperDuration: prev.paperDuration || calculatedDurationStr,
      }));
    }
  }, [isOpen, derivedMarks, calculatedDurationStr]);

  const showNotify = (type, title, message) =>
    setNotify({ isOpen: true, type, title, message });

  const handleLanguageSelect = (lang) => {
    setSelectedLanguage(lang);
    setCustomQuestions(null);
    setStep("form");
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextValue = type === "checkbox" ? checked : value;
    if (name === "totalMarks") {
      userModifiedMarksRef.current = true;
    }
    if (PERSISTED_KEYS.has(name)) {
      updateSavedSettings({ [name]: nextValue });
    }
    setForm((prev) => ({ ...prev, [name]: nextValue }));
  };

  const handleSetField = (name, value) => {
    if (name === "totalMarks") {
      userModifiedMarksRef.current = true;
    }
    if (PERSISTED_KEYS.has(name)) {
      updateSavedSettings({ [name]: value });
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleOpenEditMode = async () => {
    if (customQuestions && customQuestions.length > 0) {
      setStep("edit-questions");
      return;
    }

    setLoadingQuestions(true);
    try {
      let loaded = null;
      if (typeof fetchPreviewQuestions === "function" && assessmentId) {
        try {
          loaded = await fetchPreviewQuestions(assessmentId, selectedLanguage);
          const coverageWarning = useAssessmentStore.getState().pageCoverageWarning;
          if (coverageWarning) showNotify("warning", "Not enough PDF pages", coverageWarning);
        } catch (fetchErr) {
          console.warn(
            "[PhysicalPaperModal] Fetch preview questions failed, using fallback templates:",
            fetchErr
          );
        }
      }

      if (Array.isArray(loaded) && loaded.length > 0) {
        setCustomQuestions(normalizeLoadedQuestions(loaded, targetAssessment, selectedLanguage));
      } else {
        setCustomQuestions(buildFallbackQuestions(targetAssessment));
      }
      setStep("edit-questions");
    } finally {
      setLoadingQuestions(false);
    }
  };

  const resetModal = () => {
    setStep("language");
    setSelectedLanguage("en");
    setForm(INITIAL_FORM);
    setNotify(INITIAL_NOTIFY);
    setIssueAlert(INITIAL_ISSUE);
    setCustomQuestions(null);
    setLoadingQuestions(false);
    hasInitializedRef.current = false;
    userModifiedMarksRef.current = false;
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  const handleSubmit = async (overrideQuestions) => {
    if (!assessmentId) {
      showNotify("error", "Error", t("noAssessment"));
      return;
    }

    if (!form.instituteName.trim()) {
      showNotify("warning", "Required", t("requiredInstitute"));
      return;
    }
    if (!form.teacherName.trim()) {
      showNotify("warning", "Required", t("requiredTeacher"));
      return;
    }
    if (!form.subjectName.trim()) {
      showNotify("warning", "Required", t("requiredSubject"));
      return;
    }

    const finalDate = form.paperDate || new Date().toISOString().split("T")[0];
    const finalTime = sanitizeTimeValue(form.paperTime);
    const finalDuration = form.paperDuration?.trim() || calculatedDurationStr || "1 Hour 30 Mins";

    const parsedMarks =
      form.totalMarks !== "" && form.totalMarks != null ? Number(form.totalMarks) : NaN;
    const finalMarks =
      !isNaN(parsedMarks) && parsedMarks > 0
        ? parsedMarks % 1 === 0
          ? Math.round(parsedMarks)
          : Number(parsedMarks.toFixed(2))
        : Math.round(calculatedTotalMarks > 0 ? calculatedTotalMarks : 100);

    updateSavedSettings({
      instituteName: form.instituteName,
      teacherName: form.teacherName,
      subjectName: form.subjectName,
      paperTime: finalTime,
      paperDuration: finalDuration,
      pageSize: form.pageSize,
    });

    const sanitizedQuestions = sanitizeSubmittedQuestions(
      overrideQuestions || customQuestions,
      selectedLanguage
    );

    const safeHeaderFontSize = Math.min(40, Math.max(8, Math.round(Number(form.headerFontSize) || 18)));
    const safeBodyFontSize = Math.min(24, Math.max(8, Math.round(Number(form.questionFontSize) || 10)));
    const safeOptionFontSize = Math.min(24, Math.max(8, Math.round(Number(form.optionFontSize) || 9)));

    setLoading(true);
    try {
      const payload = {
        language: selectedLanguage,
        instituteName: form.instituteName,
        teacherName: form.teacherName,
        subjectName: form.subjectName,
        paperDate: finalDate,
        paperTime: finalTime,
        paperDuration: finalDuration,
        totalMarks: finalMarks,
        notes: form.notes,
        pageSize: form.pageSize.toUpperCase(),
        headerFontSize: safeHeaderFontSize,
        bodyFontSize: safeBodyFontSize,
        optionFontSize: safeOptionFontSize,
        outputFormat: "pdf",
        includeAnswerKey: Boolean(form.includeAnswerKey),
        includeStudentInfo: Boolean(form.includeStudentInfo),
        groupBySection: Boolean(form.groupBySection),
        showMarksPerQuestion: Boolean(form.showMarksPerQuestion),
        showPageNumbers: Boolean(form.showPageNumbers),
        shuffleQuestions: Boolean(form.shuffleQuestions),
        shuffleOptions: Boolean(form.shuffleOptions),
        shortAnswerLines: Math.max(0, Math.min(8, Number(form.shortAnswerLines ?? 2))),
        ...(sanitizedQuestions.length > 0 ? { questions: sanitizedQuestions } : {}),
      };

      const blob = await generatePhysicalPaper(assessmentId, payload);

      const fileName = `${sanitizeFileName(assessmentTitle || form.subjectName)}_Paper_${selectedLanguage.toUpperCase()}.pdf`;
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", fileName);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);

      const coverageWarning = useAssessmentStore.getState().pageCoverageWarning;
      if (coverageWarning) {
        showNotify("warning", t("paperGenerated"), coverageWarning);
        return;
      }
      showNotify("success", "Success", t("paperGenerated"));
      setTimeout(() => {
        resetModal();
        onClose();
      }, 1000);
    } catch (err) {
      console.error("[PhysicalPaperModal] Paper generation error:", err);
      const errMsg = err?.message || "Failed to generate paper";
      setIssueAlert({
        isOpen: true,
        title: "PDF Generation Issue Detected",
        message: errMsg,
        details:
          "The system was unable to generate the physical paper with automated settings (e.g. AI generation timeout, missing questions, or option count mismatch). You can enter Edit Mode to manually add, edit, or adjust questions and options, then download directly.",
      });
    } finally {
      setLoading(false);
    }
  };

  return {
    step,
    setStep,
    selectedLanguage,
    form,
    loading,
    notify,
    setNotify,
    issueAlert,
    setIssueAlert,
    customQuestions,
    setCustomQuestions,
    loadingQuestions,
    targetAssessment,
    calculatedTotalMarks,
    calculatedDurationStr,
    t,
    isRTL,
    isQuranic,
    handleLanguageSelect,
    handleChange,
    handleSetField,
    handleOpenEditMode,
    handleSubmit,
    handleClose,
  };
}
