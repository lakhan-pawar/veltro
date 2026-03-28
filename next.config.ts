import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: [
       { protocol: 'https', hostname: 'www.thesportsdb.com' },
       { protocol: 'https', hostname: 'public.blob.vercel-storage.com' }
    ]
  },
  
  // 1. Performance: Externalize heavy Three.js from the Server session
  // Ensures Three.js only loads on Client, preventing hydration bloat.
  serverExternalPackages: ["three"],

  reactCompiler: true,
  experimental: {
     // 2. Automated CSS Optimization
     optimizeCss: false,
  },
  turbopack: {},

  // 4. Webpack performance tweaks
  webpack: (config, { isServer }) => {
    if (!isServer) {
       config.resolve.fallback = { fs: false, path: false };
    }
    return config;
  }
};

// 5. Conditional Bundle Analysis
export default withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
})(nextConfig);
