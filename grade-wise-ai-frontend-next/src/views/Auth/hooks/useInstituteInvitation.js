"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { acceptInvitationApi, viewInvitationApi } from "@/features/institutes/api.js";
import useFormFields from "@/hooks/useFormFields.js";
import { joinInstituteSchema } from "@/schemas/instituteSchemas.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** What an invitation offers, and accepting it. A new account, or one somebody else made, gets a new password. */
export default function useInstituteInvitation() {
  const { token } = useParams();
  const query = useQuery({
    queryKey: ["institute-invitation", token],
    queryFn: async () => (await viewInvitationApi(token)).data.data,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const { formData, errors, handleChange, validate } = useFormFields({ password: "", confirmPassword: "" });
  const [isJoining, setIsJoining] = useState(false);
  const [failure, setFailure] = useState(null);
  /** `{ email, instituteName }` once accepted. */
  const [joined, setJoined] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const { needsPassword } = query.data;
    if (needsPassword && !validate(joinInstituteSchema)) return;
    setIsJoining(true);
    setFailure(null);
    try {
      setJoined((await acceptInvitationApi(token, needsPassword ? formData.password : undefined)).data.data);
    } catch (error) {
      setFailure(getErrorMessage(error, "You could not join. Please try again."));
    } finally {
      setIsJoining(false);
    }
  };

  return { query, formData, errors, handleChange, handleSubmit, isJoining, failure, joined };
}
