import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '3001',
      },
      // Backend de producción en Render (acepta cualquier subdominio .onrender.com)
      {
        protocol: 'https',
        hostname: '*.onrender.com',
      },
    ],
  },
};

export default nextConfig;
