import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
