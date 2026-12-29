/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["web-push", "bcryptjs", "exceljs", "jszip", "pg"],
};

export default nextConfig;
