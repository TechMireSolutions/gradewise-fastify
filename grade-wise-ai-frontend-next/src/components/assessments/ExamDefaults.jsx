import { PageLoader } from "@/components/ui/index.js";
import { usePublicSettingsQuery } from "@/hooks/usePublicSettings.js";

/** Shows an exam form only when the defaults it starts from are loaded. They always arrive: see `loadPublicSettings`. */
export default function ExamDefaults({ children }) {
  return usePublicSettingsQuery().isReady ? children : <PageLoader message="Loading..." />;
}
