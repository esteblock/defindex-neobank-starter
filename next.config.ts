import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
    resolveAlias: {
      // Stellar Wallets Kit 2.x (from JSR, scope @creit-tech) bundles the MetaMask
      // module, which imports ModuleType from the old npm name @creit.tech. Point that
      // name at the kit's own types entry instead of installing a second copy.
      "@creit.tech/stellar-wallets-kit": "@creit-tech/stellar-wallets-kit/types",
    },
  },
};

export default nextConfig;
