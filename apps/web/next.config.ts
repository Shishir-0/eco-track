import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@ecotrack/shared'],
  serverExternalPackages: ['pdfkit', 'argon2'],
  images: {
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost', port: '4000' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: '**' },
    ],
  },
};

export default nextConfig;
