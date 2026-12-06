import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["*.run.app"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
