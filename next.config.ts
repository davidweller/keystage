import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keep @cortex-js/compute-engine external on server bundles so serverless cold starts stay lean
  serverExternalPackages: ["@cortex-js/compute-engine"],
};

export default nextConfig;
