import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: '2mb' } },
  outputFileTracingIncludes: {
    // Signing actions also render a private preview before committing. Their
    // workers include dynamic dealer pages, so PDF-route traces alone omit the
    // font in a standalone/serverless deployment. These are server files only.
    '/*': ['./assets/fonts/DejaVuSans.ttf', './assets/fonts/LICENSE-DejaVu.txt', './assets/fonts/EastAsian.ttf.gz', './assets/fonts/LICENSE-EastAsian.txt'],
    '/customer-document/pdf': ['./assets/fonts/**/*'], '/customer-document/evidence': ['./assets/fonts/**/*'], '/api/offers/*/pdf': ['./assets/fonts/**/*'], '/api/contracts/*/pdf': ['./assets/fonts/**/*'], '/api/contract-signings/*/pdf': ['./assets/fonts/**/*'], '/api/contract-signings/*/evidence': ['./assets/fonts/**/*'], '/api/purchase-condition/*/*/pdf': ['./assets/fonts/**/*'], '/api/advertising/invoices/*/pdf': ['./assets/fonts/**/*'], '/api/advertising/financial/*/pdf': ['./assets/fonts/**/*'], '/api/advertising/issued/*/pdf': ['./assets/fonts/**/*'], '/api/advertising/credits/*/pdf': ['./assets/fonts/**/*'],
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
    ] },
    { source: '/api/company-store-profile/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
    { source: '/api/public-stores/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'no-store, max-age=0' }] },
    { source: '/api/internal/advertising/blocket/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'private, no-store, max-age=0' }] },
    { source: '/handlare/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'no-store, max-age=0' }] },
    { source: '/api/dealer-companies', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
    { source: '/auth/invitation', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'private, no-store' }] },
    { source: '/activate-account', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'private, no-store' }] },
    { source: '/customer-document/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'private, no-store, max-age=0' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    { source: '/pdf-document/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'private, no-store, max-age=0' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }];
  }
};
export default nextConfig;
