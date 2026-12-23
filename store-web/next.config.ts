import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
