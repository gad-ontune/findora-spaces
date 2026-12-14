import path from "node:path";

import type { NextConfig } from "next";

const STALE_BACKENDS = new Set([
  "http://api:8000",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
  "https://findora-api-qg6b.onrender.com",
]);

function isPrivateHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "api" ||
    hostname === "0.0.0.0" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("10.") ||
    hostname.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
    !hostname.includes(".")
  );
}

function backendUrl(): string {
  const configured = (
    process.env.BACKEND_URL ??
    process.env.BACKEND_INTERNAL_URL ??
    process.env.INTERNAL_API_URL
  )?.replace(/\/+$/, "");

  if (process.env.VERCEL) {
    if (configured) {
      try {
        const { hostname } = new URL(configured);
        if (!STALE_BACKENDS.has(configured) && !isPrivateHost(hostname)) {
          return configured;
        }
      } catch {
        // Invalid URL: use the known production API.
      }
    }
    return "https://findora-spaces.onrender.com";
  }

  return configured ?? "http://127.0.0.1:8000";
}

const backend = backendUrl();

const nextConfig: NextConfig = {
  // Vercel and Render's native Node runtime use `next start`; the standalone
  // bundle is only built by the Docker image.
  ...(process.env.NEXT_OUTPUT === "standalone"
    ? { output: "standalone" as const }
    : {}),
  // Keep the standalone output self-contained even when a parent directory
  // contains another lockfile (which would otherwise be inferred as the root).
  outputFileTracingRoot: path.resolve(process.cwd()),
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "127.0.0.1" },
      { protocol: "http", hostname: "localhost" },
    ],
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
      { source: "/media/:path*", destination: `${backend}/media/:path*` },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
