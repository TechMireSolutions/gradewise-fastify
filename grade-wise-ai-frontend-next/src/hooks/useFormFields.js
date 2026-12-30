import { useCallback, useState } from "react";
import { parseZodFieldErrors } from "@/utils/parseZodFieldErrors.js";

/**
 * Values, errors and change handling for a small form checked by a Zod schema.
 * `fieldIds` maps a field name to its element id when the two differ.
 */
export default function useFormFields(initialValues, fieldIds = {}) {
  const [initial] = useState(initialValues);
  const [formData, setFormData] = useState(initialValues);
  const [errors, setErrors] = useState({});

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: "" } : prev));
  }, []);

  const resetForm = useCallback(() => {
    setFormData(initial);
    setErrors({});
  }, [initial]);

  /** Shows the schema's messages, focuses the first invalid field, and says whether the form is valid. */
  const validate = (schema) => {
    const result = schema.safeParse(formData);
    const fieldErrors = result.success ? {} : (parseZodFieldErrors(result.error) ?? {});
    setErrors(fieldErrors);
    const [firstInvalid] = Object.keys(fieldErrors);
    if (firstInvalid) document.getElementById(fieldIds[firstInvalid] ?? firstInvalid)?.focus();
    return result.success;
  };

  return { formData, errors, handleChange, resetForm, validate };
}
