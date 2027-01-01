import { useQuery } from "@tanstack/react-query";
import { DEFAULT_PUBLIC_SETTINGS, loadPublicSettings } from "@/lib/publicSettings.js";

/** The contact details and times to show in texts. */
export default function usePublicSettings() {
  const { data } = useQuery({
    queryKey: ["public-settings"],
    queryFn: loadPublicSettings,
    placeholderData: DEFAULT_PUBLIC_SETTINGS,
    staleTime: Infinity,
  });
  return data;
}
