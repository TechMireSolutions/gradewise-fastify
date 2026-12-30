"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import StatusPage from "@/components/layout/StatusPage.jsx";
import Button from "@/components/ui/Button.jsx";
import PageLoader from "@/components/ui/PageLoader.jsx";
import useAuthStore from "@/features/auth/store.js";
import useHydrated from "@/hooks/useHydrated.js";
import { btn, pageTitle } from "@/lib/ui.js";
import { getDestinationRoute, getLoginPath } from "@/utils/redirectByRole.js";

function isRoleAuthorized(role, requiredRole) {
  if (!requiredRole || role === "super_admin") return true;
  return [requiredRole].flat().includes(role);
}

/** Shows its children to signed-in users with the required role. The server still checks every request. */
export default function ProtectedRoute({ requiredRole, children }) {
  const { user, fetchMe } = useAuthStore();
  const router = useRouter();
  const hydrated = useHydrated();
  const [check, setCheck] = useState("pending"); // "pending", "done" or "failed"
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    const goToLogin = () => {
      if (!cancelled) router.replace(getLoginPath(window.location.pathname + window.location.search));
    };

    fetchMe()
      .then((currentUser) => {
        if (currentUser?.role) {
          if (!cancelled) setCheck("done");
        } else goToLogin();
      })
      .catch((error) => {
        // Only a 401 means signed out. After a network or server failure the page
        // stays open: sending a student to sign in would interrupt an exam.
        if (error.status === 401) goToLogin();
        else if (!cancelled) setCheck("failed");
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, router, fetchMe, attempt]);

  const role = hydrated ? user?.role : null;
  if (role && isRoleAuthorized(role, requiredRole)) return children;
  if (check === "failed") {
    const retry = () => {
      setCheck("pending");
      setAttempt((count) => count + 1);
    };
    return (
      <StatusPage
        heading={<h1 className={pageTitle}>We could not check your access</h1>}
        description="The server did not answer. Please check your connection and try again."
      >
        <Button type="button" onClick={retry}>Try again</Button>
      </StatusPage>
    );
  }
  if (!role || check === "pending") return <PageLoader message="Checking your access..." />;

  return (
    <StatusPage
      heading={<h1 className={pageTitle}>You cannot open this page</h1>}
      description="Your account does not have access to it. If you think it should, ask an administrator."
    >
      <Link href={getDestinationRoute(role)} className={btn.primary}>
        Go to my dashboard
      </Link>
    </StatusPage>
  );
}
