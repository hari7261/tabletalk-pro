/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  allowedDevOrigins: ['192.168.29.212:3000', '192.168.29.212', 'localhost:3000', '192.168.29.121', '192.168.29.121:3000'],
  experimental: {
    serverActions: {
      allowedOrigins: ['192.168.29.212:3000', '192.168.29.212', 'localhost:3000', '192.168.29.121', '192.168.29.121:3000'],
    },
  },
};

export default nextConfig;
