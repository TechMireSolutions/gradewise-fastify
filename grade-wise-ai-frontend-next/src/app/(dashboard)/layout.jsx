"use client";

import dynamic from "next/dynamic";

const Navbar = dynamic(() => import("@/components/layout/Navbar"), {
  ssr: false,
  loading: () => (
    <div
      className="sticky top-0 z-50 h-16 border-b border-border bg-nav/90 backdrop-blur-xl"
      aria-hidden="true"
    />
  ),
});
const Footer = dynamic(() => import("@/components/layout/Footer"), { ssr: false });
const MobileBottomNav = dynamic(() => import("@/components/layout/MobileBottomNav"), {
  ssr: false,
});

export default function DashboardLayout({ children }) {
  return (
    <>
      <Navbar />
      <div className="flex-1 bg-background transition-colors duration-200">
        {children}
      </div>
      <Footer />
      <MobileBottomNav />
    </>
  );
}
