/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  compress: true,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["web-push", "bcryptjs", "exceljs", "jszip", "pg"],
};

export default nextConfig;
