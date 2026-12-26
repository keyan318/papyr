/**
 * Checks that a running copy of the website sends its security headers, and that every script written into its pages is one they allow.
 * Run it after `npx expo export --platform web` and `npx expo serve`: node scripts/check-headers.mjs http://localhost:8081
 */
import { createHash } from 'node:crypto';

const site = (process.argv[2] ?? 'http://localhost:8081').replace(/\/$/, '');
const NEEDED = ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'strict-transport-security', 'permissions-policy', 'cross-origin-opener-policy'];
let wrong = 0;
const say = (page, what) => {
  wrong += 1;
  console.error(`${page}: ${what}`);
};

await Promise.all(
  ['/', '/privacy', '/profile', '/settings', '/auth', '/sign-in', `/j/${'0'.repeat(32)}`, '/write/annual-review', '/not-a-page'].map(async (page) => {
    const res = await fetch(site + page, { signal: AbortSignal.timeout(20000) });
    for (const name of NEEDED) if (!res.headers.get(name)) say(page, `${name} is missing`);
    const policy = res.headers.get('content-security-policy') ?? '';
    if (/script-src[^;]*\s'unsafe-(inline|eval)'/.test(policy)) say(page, 'the policy allows any script');
    if (!/connect-src[^;]*https:\/\//.test(policy)) say(page, 'the policy leaves out the Supabase address, so signing in would fail');
    for (const [, attrs, code] of (await res.text()).matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/\bsrc=/.test(attrs)) continue;
      if (!policy.includes(`'sha256-${createHash('sha256').update(code).digest('base64')}'`)) say(page, `browsers will refuse this script; update src/lib/inline.js: ${code.slice(0, 80)}`);
    }
  }),
);
console.log(wrong ? `${wrong} problems` : 'Every page sends its security headers.');
process.exitCode = wrong ? 1 : 0;
