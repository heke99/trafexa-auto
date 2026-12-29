/** Keep remote archives on HTTPS. The local Supabase CLI serves HTTP on port 54321. */
export function isArchiveOrigin(url: URL, configured: string): boolean {
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return false;
  if (url.protocol === 'https:') return true;
  return process.env.NEXT_PUBLIC_TRAFEXA_DEPLOYMENT_TARGET === 'local'
    && !process.env.VERCEL && !process.env.VERCEL_ENV
    && ['http://127.0.0.1:54321', 'http://localhost:54321'].includes(url.origin)
    && (configured === url.origin || configured === url.origin + '/');
}
