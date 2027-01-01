"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "react-hot-toast";
import { Button, Modal } from "@/components/ui/index.js";
import useAuthStore from "@/features/auth/store.js";
import usePublicSettings from "@/hooks/usePublicSettings.js";
import { getLoginPath } from "@/utils/redirectByRole.js";

const WARNING_MS = 60 * 1000;
const RESET_THROTTLE_MS = 30 * 1000;

const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "wheel", "focus"];

/** Signs an idle user out after `idleMinutes` of the settings, with a warning one minute before. Any activity keeps the session. */
export default function AutoLogout() {
  const router = useRouter();
  const pathname = usePathname();
  const authenticated = useAuthStore((state) => Boolean(state.user?.role));
  const idleMs = usePublicSettings().times.idleMinutes * 60 * 1000;
  const [isWarning, setIsWarning] = useState(false);
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!authenticated) return;

    let warningTimer;
    let logoutTimer;
    let lastReset = 0;
    let warned = false;

    const clearTimers = () => {
      clearTimeout(warningTimer);
      clearTimeout(logoutTimer);
    };

    const logoutIdle = async () => {
      setIsWarning(false);
      try {
        await useAuthStore.getState().logout();
      } catch {
        // logout() clears local state in a finally block
      }
      toast("You were signed out because you were inactive.");
      router.replace(getLoginPath(pathnameRef.current));
    };

    const resetTimers = () => {
      const now = Date.now();
      if (!warned && now - lastReset < RESET_THROTTLE_MS) return;
      lastReset = now;
      warned = false;
      setIsWarning(false);
      clearTimers();
      warningTimer = setTimeout(() => {
        warned = true;
        setIsWarning(true);
      }, idleMs - WARNING_MS);
      logoutTimer = setTimeout(logoutIdle, idleMs);
    };

    resetTimers();
    for (const event of ACTIVITY_EVENTS) window.addEventListener(event, resetTimers, { passive: true });

    return () => {
      clearTimers();
      setIsWarning(false);
      for (const event of ACTIVITY_EVENTS) window.removeEventListener(event, resetTimers);
    };
  }, [authenticated, idleMs, router]);

  return (
    <Modal
      isOpen={isWarning}
      onClose={() => setIsWarning(false)}
      type="warning"
      title="Are you still there?"
      message="You have been inactive for a while and will be signed out in one minute."
      actions={
        <div className="flex justify-end">
          <Button variant="primary" onClick={() => setIsWarning(false)}>
            Stay signed in
          </Button>
        </div>
      }
    />
  );
}
