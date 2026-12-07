import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Geliştirme sırasında sol alttaki Next.js dev tools göstergesini kapatır
  devIndicators: false,
};

export default nextConfig;
