import { Amiri, IBM_Plex_Sans, IBM_Plex_Sans_Arabic, Newsreader, Noto_Nastaliq_Urdu } from "next/font/google";
import { Toaster } from "react-hot-toast";
import Providers from "@/components/Providers.jsx";
import { ThemeScript } from "@/components/theme";
import SkipLink from "@/components/layout/SkipLink.jsx";
import { getServerSettings, getTitles } from "@/lib/serverSettings.js";
import "./globals.css";

// Next.js puts a stand-in made from Arial or Times New Roman right after a font. Both have Arabic
// letters, so they would be used before our own fonts for them: `adjustFontFallback` turns it off.
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-plex-sans",
  display: "swap",
  adjustFontFallback: false,
});

// The same design drawn for Arabic script. Loaded only when a page shows it.
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-arabic",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
  adjustFontFallback: false,
});

// The script that Urdu is read in, for exam questions and answers. Loaded only when a page shows it.
const nastaliq = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  variable: "--font-nastaliq",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
});

const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
  preload: false,
});

export const generateMetadata = async () => ({
  title: await getTitles(),
  description: "Build exams, give every student their own paper, and return marks with an explanation for each grade.",
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
  // Needed so env(safe-area-inset-*) works on notched phones (see safe-area-* utilities)
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1b1d" },
  ],
};

export default async function RootLayout({ children }) {
  return (
    <html lang="en" className={`h-full antialiased ${plexSans.variable} ${plexArabic.variable} ${newsreader.variable} ${amiri.variable} ${nastaliq.variable}`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans" suppressHydrationWarning>
        <SkipLink />
        <Providers settings={await getServerSettings()}>{children}</Providers>
        <Toaster
          position="top-right"
          containerStyle={{ top: "4.5rem" }}
          toastOptions={{
            duration: 4000,
            // Errors stay on screen longer so they can be read before they disappear
            error: { duration: 7000 },
            className: "!bg-toast !text-foreground !border !border-toast-border",
            style: {
              borderRadius: "8px",
              padding: "16px",
            },
          }}
        />
      </body>
    </html>
  );
}
