/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,

  images: {
    remotePatterns: [
      // ── Any chakancha.com subdomain ───────────────────────────────
      {
        protocol: 'https',
        hostname: '**.chakancha.com',
      },
      // ── Local development backend ─────────────────────────────────
      // Required so Next.js Image optimisation works against localhost:8000
      {
        protocol: 'http',
        hostname: 'localhost',
        port:     '8000',
      },
      // ── Supabase Storage (kept for future media uploads) ──────────
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      // ── Production backend, by its Railway domain ─────────────────
      //
      // next/image refuses any host that is not listed here, and refusing
      // looks exactly like a broken file: the gallery shows alt text while
      // the same picture loads fine on a shop card, which uses a plain <img>.
      //
      // The backend answers on its railway.app domain, and that is what
      // NEXT_PUBLIC_API_URL points at. api.chakancha.com was once meant to
      // front it but was never pointed at Railway -- it resolves to an empty
      // Vercel project and 404s, so it is not listed.
      {
        protocol: 'https',
        hostname: '**.up.railway.app',
      },
      {
        protocol: 'https',
        hostname: '**.railway.app',
      },
      // ── Unsplash (placeholder images during dev) ──────────────────
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      // ── OpenAI DALL-E generated images ────────────────────────────
      {
        protocol: 'https',
        hostname: 'oaidalleapiprodscus.blob.core.windows.net',
      },
    ],
    formats: ['image/webp', 'image/avif'],
  },

  // ── Experimental features ─────────────────────────────────────────────────
  experimental: {
    optimizeCss: true,
  },

  // ── Environment variables passed to the browser ───────────────────────────
  // NEXT_PUBLIC_* vars are automatically available client-side.
  // Listing them here is optional but makes the config explicit.
  env: {
    NEXT_PUBLIC_API_URL:  process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  },

  // ── Security headers ──────────────────────────────────────────────────────
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key:   'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key:   'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key:   'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key:   'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          // ── CORS preflight for API calls from the browser ──────────
          // Allows the frontend at chakancha.com to call the backend
          {
            key:   'Access-Control-Allow-Origin',
            value: process.env.NEXT_PUBLIC_API_URL || 'https://web-production-53f45.up.railway.app',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;