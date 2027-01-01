"use client";

import usePublicSettings from "@/hooks/usePublicSettings.js";
import { inWords } from "@/utils/inWords.js";

export const CompanyName = () => <strong>{usePublicSettings().contact.companyName}</strong>;

/** One of the times in the settings, such as "24 hours". */
export const TimeSetting = ({ name, unit }) => inWords(usePublicSettings().times[name], unit);
