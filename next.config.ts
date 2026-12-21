import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // In development, proxy /api/* to the local Node server (port 4000).
  // In production, the /api/* routes are handled by the Next.js app itself
  // (e.g. /api/config → the Node Express /api/config route, or environment
  // variables for the Python backend). No external proxy in production.
  async rewrites() {
    if (process.env.NODE_ENV === 'development') {
      return [
        {
          source: '/api/:path*',
          destination: 'http://localhost:4000/api/:path*',
        },
      ];
    }
    return [];
  },
  // Requests use the same origin by default. Set NEXT_PUBLIC_API_URL to point
  // the browser at a separate API host if ever needed.
};

export default nextConfig;
