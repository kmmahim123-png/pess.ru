/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  experimental: {
    serverComponentsExternalPackages: ["web-push", "bcryptjs", "exceljs", "jszip"],
  },
};

export default nextConfig;
