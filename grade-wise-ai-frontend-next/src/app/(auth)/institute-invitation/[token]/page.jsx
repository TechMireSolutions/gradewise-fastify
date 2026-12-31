"use client";

import dynamic from "next/dynamic";

const InstituteInvitation = dynamic(() => import("@/views/Auth/InstituteInvitation"), { ssr: false });

export default function Page() {
  return <InstituteInvitation />;
}
