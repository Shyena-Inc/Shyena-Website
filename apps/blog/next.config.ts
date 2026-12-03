import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

initOpenNextCloudflareForDev();

const config: NextConfig = {
  basePath: "/blog",
  transpilePackages: ["@shyena/website-analytics"],
  poweredByHeader: false,
  images: { unoptimized: true },

};

export default config;
