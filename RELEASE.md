# Releasing Papyr

The website and the Android app are released separately. The website goes first, because the app needs its address for share links.

## Once

1. Make a free account at https://expo.dev, then log in and link this project. This adds a project ID to `app.json`; commit it.

   ```bash
   npx eas-cli@latest login
   ```

   ```bash
   npx eas-cli@latest init
   ```

2. In the Supabase dashboard:
   - SQL Editor: run `supabase/migrations/20261224000000_delete_account.sql`. Without it, Delete account fails.
   - Authentication, URL Configuration: add `papyr://**` to the redirect URLs. Without it, Google sign-in and email links can't return to the app.

3. Publish the website (below), then give the Android build its settings. Use the values from `.env.local`, and the website's address without a slash at the end.

   ```bash
   npx eas-cli@latest env:set --environment production --visibility plaintext --name EXPO_PUBLIC_SUPABASE_URL --value "..."
   ```

   ```bash
   npx eas-cli@latest env:set --environment production --visibility plaintext --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "..."
   ```

   ```bash
   npx eas-cli@latest env:set --environment production --visibility plaintext --name EXPO_PUBLIC_SITE_URL --value "https://....expo.app"
   ```

## The website

```bash
npx expo export --platform web
```

```bash
npx eas-cli@latest deploy --prod
```

## The Android app

1. Raise `version` in `app.json`, then build:

   ```bash
   npx eas-cli@latest build --platform android --profile apk
   ```

   Let Expo make and keep the signing key. Every update must be signed with the same one, or phones refuse to install it.

2. Install it on a real phone and check signing in, adding photos, closing and reopening, sharing a link, and deleting a test account.

3. Name the file `papyr.apk` and add it to a new GitHub release. The website's button always downloads that file from the newest release, so the name must not change.
