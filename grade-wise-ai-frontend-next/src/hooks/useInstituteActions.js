"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { SCOPED_ASSESSMENTS_KEY } from "@/features/assessments/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { INSTITUTES_KEY } from "./useInstitutes.js";

/**
 * Changes to an institute. Both functions take a request and what to say when it succeeds: a
 * text, or a function of the reply. `save` rejects on failure, for a dialog that shows the
 * reason itself. `attempt` reports it and never rejects: it resolves to undefined.
 */
export default function useInstituteActions() {
  const queryClient = useQueryClient();
  const [isBusy, setIsBusy] = useState(false);

  const save = async (request, message) => {
    setIsBusy(true);
    try {
      const { data } = (await request).data;
      await Promise.all(
        [INSTITUTES_KEY, SCOPED_ASSESSMENTS_KEY].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
      );
      const text = typeof message === "function" ? message(data) : message;
      if (text) toast.success(text);
      return data;
    } finally {
      setIsBusy(false);
    }
  };

  const attempt = (request, message) =>
    save(request, message).catch((error) => {
      toast.error(getErrorMessage(error, "Nothing was changed. Please try again."));
    });

  return { isBusy, save, attempt };
}
