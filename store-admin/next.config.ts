import type { NextConfig } from "next";

const config: NextConfig = {
  async rewrites() {
    const upstream = process.env.LARAVEL_UPSTREAM?.replace(/\/$/, "");
    if (!upstream) return [];
    return [
      { source: "/api/staff/:path*", destination: upstream + "/api/staff/:path*" },
      { source: "/api/logout", destination: upstream + "/api/logout" },
      { source: "/sanctum/:path*", destination: upstream + "/sanctum/:path*" }
    ];
  },
  devIndicators: false,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Frame-Options", value: "DENY" },
    ] }];
  },
};

export default config;
