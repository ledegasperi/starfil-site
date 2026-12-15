import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Modelo de cache clássico (revalidate por rota): mais previsível para o prazo do MVP.
  cacheComponents: false,
  partialPrefetching: false,
  output: "standalone",
  experimental: { serverActions: { bodySizeLimit: "30mb" } },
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
