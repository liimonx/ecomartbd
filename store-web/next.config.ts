import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const upstream = process.env.LARAVEL_UPSTREAM?.replace(/\/$/, "");
    if (!upstream) return [];
    return [
      { source: "/api/:path*", destination: upstream + "/api/:path*" },
      { source: "/sanctum/:path*", destination: upstream + "/sanctum/:path*" }
    ];
  },
  sassOptions: { quietDeps: true },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
