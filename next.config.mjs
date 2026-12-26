/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '4.5mb', // same as Vercel's own limit. Keep MAX_PHOTO_MB (lib/constants.js) below it
    },
  },
  allowedDevOrigins: ['192.168.*.*'],
};

export default nextConfig;

import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
