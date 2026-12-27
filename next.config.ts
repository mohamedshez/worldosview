import type { NextConfig } from "next";

const publicMobileApiCorsHeaders = [
  { key: 'Access-Control-Allow-Origin', value: '*' },
  { key: 'Access-Control-Allow-Methods', value: 'GET, OPTIONS' },
  { key: 'Access-Control-Allow-Headers', value: 'Accept, Content-Type' },
];

const publicMobileApiRoutes = [
  '/api/health',
  '/api/earthquakes',
  '/api/fires',
  '/api/portugal-hazards',
  '/api/geosearch',
  '/api/region-dossier',
];

const nextConfig: NextConfig = {
  // Vercel supplies its own deployment adapter; keep standalone output for
  // Docker and other self-hosted builds only.
  output: process.env.VERCEL ? undefined : 'standalone',
  serverExternalPackages: ['ws'],
  transpilePackages: ['react-map-gl', 'mapbox-gl'],
  // Type errors block the build again. They were suppressed while 17 stood
  // unfixed; those are cleared, so the gate can do its job — the AstraPanel
  // crash (createPortal used without an import) shipped precisely because
  // nothing stopped it.
  typescript: {
    ignoreBuildErrors: false,
  },
  // No images.remotePatterns: next/image only serves files from /public. Remote
  // pictures (camera frames, thumbnails) use plain <img>. If one ever needs the
  // optimiser, list its exact host rather than a wildcard.
  async headers() {
    const devEval = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
    const contentSecurityPolicy = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${devEval}`,
      "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' blob: https: wss:",
      "media-src 'self' blob: https:",
      "frame-src 'self' https:",
      "worker-src 'self' blob:",
      "manifest-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      "upgrade-insecure-requests",
    ].join('; ');

    return [
      ...publicMobileApiRoutes.map((source) => ({
        source,
        headers: publicMobileApiCorsHeaders,
      })),
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=(), usb=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
