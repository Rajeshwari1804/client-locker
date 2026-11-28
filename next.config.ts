import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Use worker threads instead of child processes for PostCSS/Tailwind CSS
    // evaluation. Child processes on Windows fail to resolve the CJS build of
    // magic-string (a @tailwindcss/node transitive dep), causing the
    // "require() of ES Module" crash. Worker threads share the same Node.js
    // module resolution graph, so the npm override (magic-string@0.30.18 CJS)
    // is correctly used.
    turbopackPluginRuntimeStrategy: "workerThreads",
  } as never,
};

export default nextConfig;
