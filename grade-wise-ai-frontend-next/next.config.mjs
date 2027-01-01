import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const FIREBASE_AUTH_DOMAIN = "grade-wise-ai-v2.firebaseapp.com";

const nextConfig = {
  // A deploy builds into another folder, so that the running site keeps its files until the swap.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  turbopack: {
    root: __dirname,
  },
  async headers() {
    return [
      {
        // Stops other sites framing the app to trick users into clicking.
        // Firebase's own sign-in pages (/__/) and the API set their own rules.
        source: "/((?!__/|api/).*)",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/instructor/resources",
        destination: "/instructor/dashboard",
        permanent: false,
      },
      {
        // The super admin had a dashboard of their own before both roles shared one.
        source: "/super-admin/:path*",
        destination: "/admin/:path*",
        permanent: true,
      },
    ];
  },
  // output: "standalone"
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5005"}/api/:path*`,
      },
      {
        source: "/__/auth",
        destination: `https://${FIREBASE_AUTH_DOMAIN}/__/auth`,
      },
      {
        source: "/__/auth/:path*",
        destination: `https://${FIREBASE_AUTH_DOMAIN}/__/auth/:path*`,
      },
      {
        source: "/__/firebase/init.json",
        destination: `https://${FIREBASE_AUTH_DOMAIN}/__/firebase/init.json`,
      },
    ];
  },
};

export default nextConfig;
