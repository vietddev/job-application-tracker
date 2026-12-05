import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Prisma query engine is loaded at runtime from the generated client
  // folder, which Next's file tracing does not pick up on its own.
  outputFileTracingIncludes: {
    "/**": ["./src/generated/prisma/*.node"],
  },
  // CV uploads are capped at 4 MB so the multipart body stays under Vercel's
  // 4.5 MB function payload limit. The proxy buffers request bodies.
  // 4.5 MB matches that platform cap. A larger body is truncated rather than
  // rejected, so the upload route also checks Content-Length and the file size.
  experimental: {
    proxyClientMaxBodySize: "4.5mb",
  },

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
