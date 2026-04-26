import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);

const appDir = path.dirname(fileURLToPath(import.meta.url));

/** Resolves the real `buffer` package; Turbopack needs a *relative* path (not an absolute one). */
const bufferModuleRelative = path
  .relative(appDir, require.resolve("buffer/"))
  .replaceAll("\\", "/");

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(appDir, ".."),
  reactStrictMode: true,
  transpilePackages: [
    "@magicblock-labs/ephemeral-rollups-sdk",
    "@solana/wallet-adapter-base",
    "@solana/wallet-adapter-phantom",
    "@solana/wallet-adapter-react",
    "@solana/wallet-adapter-react-ui",
    "@solana/wallet-adapter-base-ui",
  ],
  /** Webpack (e.g. `next build` / `next dev --webpack`): `buffer` fallback for the SDK. */
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      buffer: require.resolve("buffer/"),
    };
    return config;
  },
  /**
   * Default `next dev` uses Turbopack; webpack config is ignored unless you pass
   * `--webpack`. Next.js 16 requires an explicit `turbopack` key when `webpack` is set.
   * Point the `buffer` import (e.g. from the bundle around the SDK) at the real npm
   * package — using a **relative** path so Turbopack does not mangle an absolute one.
   */
  turbopack: {
    resolveAlias: {
      buffer: bufferModuleRelative,
    },
  },
};

export default nextConfig;
