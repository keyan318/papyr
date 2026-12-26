import { createHash } from 'node:crypto';

import { ARRIVE, EXPO, WORKER } from './src/lib/inline';

/** Everything else is in app.json. This adds what the website tells browsers to allow, which depends on the server's address. */
export default ({ config }) => ({
  ...config,
  plugins: config.plugins.map((plugin) => (plugin[0] === 'expo-router' ? ['expo-router', { ...plugin[1], headers: headers() }] : plugin)),
});

function headers() {
  const always = {
    // Nobody may show Papyr inside their own page, to trick people into tapping it.
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    // The address of a shared journal is its only key, so it's never passed on to other sites.
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
    'Strict-Transport-Security': 'max-age=63072000',
  };
  // The development server needs scripts and connections that the published site must not have.
  if (process.env.NODE_ENV !== 'production') return always;

  const server = process.env.EXPO_PUBLIC_SUPABASE_URL ? new URL(process.env.EXPO_PUBLIC_SUPABASE_URL).origin : '';
  // Journals written with others are kept in step over a connection of its own kind.
  const live = server.replace(/^http/, 'ws');
  const scripts = [ARRIVE, WORKER, EXPO].map((s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`).join(' ');
  const policy = {
    'default-src': "'self'",
    // The PDF reader unpacks some pictures with WebAssembly, which can't touch the page. Plain eval stays refused.
    'script-src': `'self' 'wasm-unsafe-eval' ${scripts}`,
    // React writes styles straight onto elements, so these can't be refused. Values from shared journals are checked in src/lib/clean.ts.
    'style-src': "'self' 'unsafe-inline'",
    'img-src': `'self' blob: data: ${server}`,
    'media-src': `'self' blob: data: ${server}`,
    'font-src': "'self' data:",
    'connect-src': `'self' blob: data: ${server} ${live}`,
    'worker-src': "'self'",
    'manifest-src': "'self'",
    'object-src': "'none'",
    // The song on the front page is played by Spotify's own player. Nothing else may be shown inside Papyr.
    'frame-src': 'https://open.spotify.com',
    'frame-ancestors': "'none'",
    'base-uri': "'none'",
    'form-action': "'self'",
  };
  return { ...always, 'Content-Security-Policy': Object.entries(policy).map(([k, v]) => `${k} ${v}`.trim()).join('; ') };
}
