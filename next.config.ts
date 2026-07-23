import type { NextConfig } from "next";

const STAGING_DEFAULT = "https://api.stage.freshterra.in";

// Fail loud: a PROD build/start must never silently fall back to staging.
if (process.env.NEXT_PUBLIC_APP_ENV === "PROD" && !process.env.API_PROXY_TARGET) {
  throw new Error(
    `[config] API_PROXY_TARGET is required when NEXT_PUBLIC_APP_ENV=PROD — ` +
      `refusing to build/start with the staging default (${STAGING_DEFAULT}). ` +
      `Set API_PROXY_TARGET=https://api.freshterra.in as a build arg AND at runtime.`,
  );
}

const API_PROXY_TARGET = process.env.API_PROXY_TARGET ?? STAGING_DEFAULT;

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  // Same-origin proxy: browser calls /api/v1/* on localhost, Next forwards
  // server-side to the BFF — no CORS. NEXT_PUBLIC_API_BASE_URL stays empty
  // so the API client uses these relative paths on the client.
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: `${API_PROXY_TARGET}/api/v1/:path*` },
    ];
  },
};

export default nextConfig;
