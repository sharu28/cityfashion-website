import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Workers has no built-in image optimizer; Cloudinary resizes instead.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: [360, 480, 640, 750, 828, 1080, 1200],
    imageSizes: [160, 240, 320],
  },
  async redirects() {
    return [
      // Style 1215 was listed as 1205 until 11 Dec 2026; keep shared links working.
      {
        source: "/products/style-1205-printed-long-top",
        destination: "/products/style-1215-printed-long-top",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.cityfashion.shop" }],
        destination: "https://cityfashion.shop/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "cityfashion.style" }],
        destination: "https://cityfashion.shop/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.cityfashion.style" }],
        destination: "https://cityfashion.shop/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "cityfashion-website.vercel.app" }],
        destination: "https://cityfashion.shop/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "cityfashion-website-sharukeshseker-gmailcoms-projects.vercel.app" }],
        destination: "https://cityfashion.shop/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "cityfashion-website-git-main-sharukeshseker-gmailcoms-projects.vercel.app" }],
        destination: "https://cityfashion.shop/:path*",
        permanent: true,
      },
    ];
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    // Put the stylesheet (~12 KB compressed) inside the page instead of a separate file, so a
    // phone on a slow connection can draw the page without waiting for one more download.
    inlineCss: true,
  },
};

export default nextConfig;

// Gives `next dev` access to the D1 binding and Worker vars through getCloudflareContext().
initOpenNextCloudflareForDev();
