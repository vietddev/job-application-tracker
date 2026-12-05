import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Prisma query engine is loaded at runtime from the generated client
  // folder, which Next's file tracing does not pick up on its own.
  outputFileTracingIncludes: {
    "/**": ["./src/generated/prisma/*.node"],
  },
  // Keep the PDF renderer and its yoga binary out of the webpack bundle so
  // the serverless function loads them from node_modules.
  serverExternalPackages: ["@react-pdf/renderer"],

  // Fully per-user pages. Cache Components prerenders a static shell and
  // rejects request-time reads (cookies, new Date) unless every one of them
  // sits behind Suspense. This app is dynamic on every screen, so leave it off.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
