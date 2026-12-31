import { useCallback, useRef, useState } from "react";
import { checkLinkApi } from "@/features/assessments/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getLinkError } from "@/utils/sourceLinks.js";

/**
 * Asks the server whether links can be read, and what they contain.
 * Results are kept by address, so changing a link hides its old result.
 */
export default function useLinkChecks() {
  /** By address: "checking", or the server's answer. */
  const [results, setResults] = useState({});
  const askedRef = useRef(new Set());

  const check = useCallback(async (rawUrl) => {
    const url = rawUrl.trim();
    if (!url || getLinkError(url)) return;
    askedRef.current.add(url);
    const store = (result) => setResults((prev) => ({ ...prev, [url]: result }));
    store("checking");
    try {
      store((await checkLinkApi(url)).data.data);
    } catch (err) {
      store({ ok: false, reason: "not_checked", message: getErrorMessage(err, "The link could not be checked."), isTemporary: true });
    }
  }, []);

  /** After leaving the field: only an address that was not checked yet. */
  const checkOnce = useCallback((url) => (askedRef.current.has(url.trim()) ? undefined : check(url)), [check]);

  /** One after the other, because each can be a large file. */
  const checkAll = useCallback(
    async (urls) => {
      for (const url of urls) await checkOnce(url);
    },
    [checkOnce]
  );

  const getResult = (url) => results[url.trim()] ?? null;
  return { getResult, check, checkOnce, checkAll };
}
