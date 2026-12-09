/** @type {import('next').NextConfig} */
const nextConfig = {
  compress: true,
  poweredByHeader: false,
  experimental: {
    // Only bundle the icons that are actually imported
    optimizePackageImports: ['lucide-react'],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async redirects() {
    // Old koregous addresses forward to the same path on Roomlet, so shared links,
    // bookmarks and search results keep working. This only matches when the request
    // arrives on one of the old hosts, so it does nothing on the Roomlet domain.
    // Add the old domain to this Vercel project (Settings > Domains) so requests reach it.
    const target = process.env.REDIRECT_TARGET_ORIGIN || 'https://roomlet.vercel.app'
    // Set REDIRECT_OLD_HOSTS=off to keep the old address serving the site for now.
    const configured = process.env.REDIRECT_OLD_HOSTS ?? 'koregous.vercel.app'
    const oldHosts =
      configured.trim().toLowerCase() === 'off'
        ? []
        : configured
            .split(',')
            .map((host) => host.trim())
            .filter(Boolean)

    return oldHosts.map((host) => ({
      source: '/:path*',
      has: [{ type: 'host', value: host }],
      destination: `${target}/:path*`,
      permanent: true, // 308: tells search engines the address has moved
    }))
  },
  async headers() {
    return [
      {
        // CORS configuration for API routes
        source: '/api/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: process.env.NODE_ENV === 'production'
              ? 'https://roomlet.app'
              : 'http://localhost:3000',
          },
          {
            key: 'Access-Control-Allow-Methods',
            value: 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
          },
          {
            key: 'Access-Control-Allow-Headers',
            value: 'Content-Type, Authorization, X-Requested-With',
          },
          {
            key: 'Access-Control-Max-Age',
            value: '86400', // 24 hours
          },
          {
            key: 'Access-Control-Allow-Credentials',
            value: 'true',
          },
        ],
      },
      {
        // Security headers for all routes EXCEPT embed
        source: '/((?!embed).*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          // Content Security Policy
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://vercel.live", // Next.js needs unsafe-inline
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: https: blob:", // Allow Cloudinary and data URLs
              "font-src 'self' data:",
              "connect-src 'self' https://*.supabase.co https://vercel.live wss://*.supabase.co https://*.r2.cloudflarestorage.com", // Supabase + Vercel + R2
              "media-src 'self' https: blob:",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              // Without frame-src the browser falls back to default-src 'self' and blocks every
              // embed block. https: only; embeds are further sandboxed in EmbedBlock.
              "frame-src https:",
              "frame-ancestors 'self'",
              "upgrade-insecure-requests",
            ].join('; '),
          },
          // Strict Transport Security (HSTS)
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
      {
        // Allow embed routes to be displayed in iframes from ANY origin
        // This MUST come after the general security headers
        source: '/embed/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors *", // Allow all origins to embed
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
        ],
      },
    ]
  },
}

module.exports = nextConfig
