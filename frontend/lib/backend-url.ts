const PRODUCTION_BACKEND = "https://findora-spaces.onrender.com";

// Values left over from earlier deployments. Vercel bakes the rewrite target
// into the build, so a stale host keeps every /api request broken until the
// project is redeployed with the right URL. Fall back to the current API when
// we detect one of these instead of trusting it.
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

export function backendUrl(): string {
  const configured = (
    process.env.BACKEND_URL ??
    process.env.BACKEND_INTERNAL_URL ??
    process.env.INTERNAL_API_URL
  )?.replace(/\/+$/, "");

  // On Vercel the browser talks to the same-origin proxy, so the proxy target
  // must be a public host. Local/dev and Docker keep their configured target.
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
    return PRODUCTION_BACKEND;
  }

  return configured ?? "http://127.0.0.1:8000";
}
