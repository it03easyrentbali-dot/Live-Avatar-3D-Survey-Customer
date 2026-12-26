// @ts-check
import { withSpatialReal } from "@spatialreal/web-sdk/next";

/** @type {import("next").NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  experimental: {
    useTypeScriptCli: false,
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  webpack(config) {
    config.resolve = config.resolve || {};
    config.resolve.fallback = {
      ...(config.resolve.fallback || {}),
      // SpatialReal bundles an optional Agora driver; this project uses LiveKit.
      "agora-rtc-sdk-ng": false,
    };
    return config;
  },
};

export default withSpatialReal(nextConfig);
