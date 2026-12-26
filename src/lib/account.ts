import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { sessionStorage } from '@/lib/session-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const client: SupabaseClient | null =
  url && key
    ? createClient(url, key, { auth: { storage: sessionStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce' } })
    : null;

export type Account = { id: string; email: string; name: string };
let account: Account | null = null;
const listeners = new Set<() => void>();

function keep(session: Session | null) {
  const user = session?.user;
  account = user ? { id: user.id, email: user.email ?? '', name: user.user_metadata.full_name ?? user.user_metadata.name ?? '' } : null;
  listeners.forEach((l) => l());
}
if (client && typeof window !== 'undefined') {
  client.auth.onAuthStateChange((_event, session) => keep(session));
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });
  }
}

export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const currentAccount = () => account;
export const isSignedIn = () => account !== null;
/** Whether they signed in just now, having read what that does, rather than having been signed in all along. */
let fresh = false;
export const justSignedIn = () => fresh;
export const useAccount = () => useSyncExternalStore(subscribe, () => account, () => null);

const SAY: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. Check them and try again.',
  email_not_confirmed: 'Confirm your email first. We sent you a link when you signed up.',
  user_already_exists: 'There is already an account with this email. Log in instead.',
  email_exists: 'There is already an account with this email. Log in instead.',
  weak_password: 'That password is too easy to guess. Try a longer one.',
  same_password: 'That is your current password. Choose a new one.',
  email_address_invalid: 'That email address doesn’t look right. Check it and try again.',
  over_email_send_rate_limit: 'We’ve sent several emails already. Wait a few minutes, then try again.',
  over_request_rate_limit: 'That was a lot of tries. Wait a few minutes, then try again.',
  provider_disabled: 'Google sign-in isn’t switched on yet. Use your email for now.',
};
/** Turns a failure into something a reader can act on. */
function explain(error: { code?: string; name?: string; message: string }): Error {
  if (error.name === 'AuthRetryableFetchError') return new Error('Papyr couldn’t connect. Check your internet and try again.');
  console.warn('Sign-in failed', error.code, error.message);
  return new Error(SAY[error.code ?? ''] ?? 'Something went wrong on our side. Try again in a moment.');
}
export function server(): SupabaseClient {
  if (client) return client;
  console.warn('Sign-in needs EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Run: npx eas-cli@latest integrations:supabase:connect');
  throw new Error('Sign-in isn’t set up yet.');
}

/**
 * The address Google and Papyr's emails come back to.
 * Expo Go only opens exp:// links, but on some phones it calls itself a built app and `createURL` answers papyr://, which it never receives.
 */
function linkTo(path: string, query = ''): string {
  const host = Constants.expoConfig?.hostUri;
  return isRunningInExpoGo() && host ? `exp://${host}/--/${path}${query}` : Linking.createURL(path) + query;
}

/** Resolves to false when they still have to confirm their email. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await server().auth.signUp({ email, password, options: { emailRedirectTo: linkTo('auth') } });
  if (error) throw explain(error);
  fresh = data.session !== null;
  return fresh;
}

export async function logIn(email: string, password: string) {
  fresh = true;
  const { error } = await server().auth.signInWithPassword({ email, password });
  if (error) throw explain(error);
}

/** Opens Google and comes back to `screen`. Resolves to false when they closed it. A browser leaves the page instead, and `screen` picks up the code when it opens again. */
export async function continueWithGoogle(screen: 'welcome' | 'sign-in'): Promise<boolean> {
  const auth = server().auth;
  const redirectTo = linkTo(screen);
  if (Platform.OS === 'web') {
    const { error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw explain(error);
    return false;
  }
  const { data, error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
  if (error) throw explain(error);
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return false;
  const back = new URL(result.url).searchParams;
  const code = back.get('code');
  if (!code) {
    if (back.get('error') === 'access_denied') return false;
    throw explain({ code: back.get('error_code') ?? undefined, message: back.get('error_description') ?? 'No code came back' });
  }
  await finishLink(code);
  return true;
}

const trades = new Map<string, Promise<void>>();
/**
 * Trades the one-time code in a link from Google or an email for a session.
 * Android can deliver the same link twice, to the screen and to the browser call, so each code is only sent once.
 */
export function finishLink(code: string): Promise<void> {
  const sent = trades.get(code);
  if (sent) return sent;
  const trade = (async () => {
    fresh = true;
    const { error } = await server().auth.exchangeCodeForSession(code);
    if (error) throw explain(error);
  })();
  trades.set(code, trade);
  return trade;
}

export async function forgotPassword(email: string) {
  const { error } = await server().auth.resetPasswordForEmail(email, { redirectTo: linkTo('auth', '?reset=1') });
  if (error) throw explain(error);
}

export async function setPassword(password: string) {
  const { error } = await server().auth.updateUser({ password });
  if (error) throw explain(error);
}

export async function logOut() {
  // Only this device; their other phones stay signed in.
  const { error } = await server().auth.signOut({ scope: 'local' });
  if (error) throw explain(error);
}
