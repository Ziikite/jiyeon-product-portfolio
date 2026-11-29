import path from "node:path";
import type { NextConfig } from "next";

// Pin the project root so a stray package.json in a parent folder is never picked as the workspace root.
const root = path.resolve(__dirname);

const nextConfig: NextConfig = {
  turbopack: { root },
  outputFileTracingRoot: root,
  // The chat API reads the reviewed knowledge documents from disk at runtime.
  outputFileTracingIncludes: {
    "/api/chat": ["./app/lib/knowledge/*.md"],
  },
};

export default nextConfig;
