import { Outfit, Amiri } from "next/font/google";
import { Toaster } from "react-hot-toast";
import Providers from "@/components/Providers.jsx";
import { ThemeScript } from "@/components/theme";
import SkipLink from "@/components/layout/SkipLink.jsx";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

export const metadata = {
  title: {
    default: "Gradewise AI - Assessment Platform",
    template: "%s | Gradewise AI",
  },
  description: "Automate question generation, evaluation, and explainable feedback using AI.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  // Needed so env(safe-area-inset-*) works on notched phones (see safe-area-* utilities)
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1f5f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0f1e" },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`h-full antialiased ${outfit.variable} ${amiri.variable}`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans" suppressHydrationWarning>
        <SkipLink />
        <Providers>{children}</Providers>
        <Toaster
          position="top-right"
          containerStyle={{ top: "4.5rem" }}
          toastOptions={{
            duration: 4000,
            // Errors stay on screen longer so they can be read before they disappear
            error: { duration: 7000 },
            className: "!bg-toast !text-foreground !border !border-toast-border backdrop-blur-md",
            style: {
              borderRadius: "12px",
              padding: "16px",
              backdropFilter: "blur(12px)",
            },
          }}
        />
      </body>
    </html>
  );
}
