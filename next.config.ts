import type { NextConfig } from "next";

const API_PROXY_TARGET =
  process.env.API_PROXY_TARGET ?? "https://api.stage.freshterra.in";

const nextConfig: NextConfig = {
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
