import type { NextConfig } from "next";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const pkg = require('./package.json') as { version: string };

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['@react-pdf/renderer', 'file-saver', 'pdfjs-dist'],
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    // Changes every build; the service worker drops old builds' chunks when it changes.
    NEXT_PUBLIC_BUILD_ID: String(Date.now()),
  },
};

export default nextConfig;
