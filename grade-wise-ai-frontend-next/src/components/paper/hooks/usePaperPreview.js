import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import useAssessmentStore from "@/features/assessments/store.js";
import { downloadUrl } from "@/utils/downloadUrl.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { sanitizeFileName } from "@/utils/paperUtils.js";
import { OPTION_LETTERS } from "../paperModalHelpers.js";

export const ANSWER_KEY = "key";

/** Makes the PDF of the chosen tab, a version ("0", "1", …) or the answer key, and keeps those already made. */
export default function usePaperPreview({ assessmentId, request, onDownloaded }) {
  const generatePhysicalPaper = useAssessmentStore((state) => state.generatePhysicalPaper);
  const [tab, setTab] = useState("0");
  /** By tab: `url` of the PDF, and the text it could not print. */
  const [files, setFiles] = useState({});
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(null);
  const createdRef = useRef([]);

  useEffect(() => {
    const created = createdRef.current;
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const makeFile = (target, format = "pdf") =>
    generatePhysicalPaper(assessmentId, {
      ...request,
      ...(target === ANSWER_KEY ? { document: "answer_key" } : { version: Number(target) }),
      format,
    });
  const makeFileRef = useRef(makeFile);
  makeFileRef.current = makeFile;

  const url = files[tab]?.url;
  useEffect(() => {
    if (url) return;
    let isCurrent = true;
    makeFileRef
      .current(tab)
      .then(({ blob, unprintable }) => {
        if (!isCurrent) return;
        const created = URL.createObjectURL(blob);
        createdRef.current.push(created);
        setFiles((prev) => ({ ...prev, [tab]: { url: created, blob, unprintable } }));
      })
      .catch((err) => {
        if (isCurrent) setError(err.message);
      });
    return () => { isCurrent = false; };
  }, [tab, url, attempt]);

  const changeTab = (next) => {
    setError("");
    setTab(next);
  };

  const retry = () => {
    setError("");
    setAttempt((count) => count + 1);
  };

  const subject = sanitizeFileName(request.subjectName);
  const language = request.language.toUpperCase();
  const getFileName = (target, extension = "pdf") => {
    const version = request.versionCount > 1 ? `Paper_${OPTION_LETTERS[Number(target)]}` : "Paper";
    return `${subject}_${target === ANSWER_KEY ? "Answer_Key" : version}_${language}.${extension}`;
  };

  /** Runs a download that first has to be made. `name` marks its button as busy. */
  const run = async (name, work) => {
    setBusy(name);
    try {
      await work();
      onDownloaded();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };
  const save = (blob, name) => {
    const created = URL.createObjectURL(blob);
    createdRef.current.push(created);
    downloadUrl(created, name);
  };

  return {
    tab,
    changeTab,
    url,
    unprintable: files[tab]?.unprintable,
    error,
    retry,
    busy,
    download: () => {
      downloadUrl(url, getFileName(tab));
      onDownloaded();
    },
    downloadWord: () => run("word", async () => save((await makeFile(tab, "docx")).blob, getFileName(tab, "docx"))),
    /** Every version and the answer key in one file. PDFs already on screen are not made again. */
    downloadAll: () =>
      run("all", async () => {
        const { zipSync } = await import("fflate");
        const contents = {};
        const targets = [...Array.from({ length: request.versionCount }, (_, version) => String(version)), ANSWER_KEY];
        for (const target of targets) {
          const blob = files[target]?.blob ?? (await makeFile(target)).blob;
          contents[getFileName(target)] = new Uint8Array(await blob.arrayBuffer());
        }
        // PDFs are compressed already.
        save(new Blob([zipSync(contents, { level: 0 })], { type: "application/zip" }), `${subject}_${language}.zip`);
      }),
  };
}
