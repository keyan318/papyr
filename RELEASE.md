# Releasing Papyr

The website, the Android app and the iPhone app are released separately. The website goes first, because the apps need its address for share links.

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
   - SQL Editor: run `supabase/migrations/20261226010000_sharing_limits.sql`. Without it, one account could fill the server's storage.
   - Authentication, URL Configuration: add `papyr://**` to the redirect URLs. Without it, Google sign-in and email links can't return to the app.

3. Publish the website (below), then give the app builds their settings. Use the values from `.env.local`, and the website's address without a slash at the end.

   ```bash
   npx eas-cli@latest env:set --environment production --visibility plaintext --name EXPO_PUBLIC_SUPABASE_URL --value "..."
   ```

   ```bash
   npx eas-cli@latest env:set --environment production --visibility plaintext --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "..."
   ```

   ```bash
   npx eas-cli@latest env:set --environment production --visibility plaintext --name EXPO_PUBLIC_SITE_URL --value "https://....expo.app"
   ```

## Security settings in Supabase

These can't be set from the code. In the dashboard, under Authentication:

- Sign In / Providers, Email: keep Confirm email on, set the minimum password length to 8 or more, and turn on Secure password change. Turn on leaked password protection if your plan has it.
- Attack Protection: a CAPTCHA stops robots from making accounts, but the app has to send its answer first. Don't turn it on until that's built, or nobody can sign in.
- URL Configuration: list only the website's own address and `papyr://**`. Remove any others, such as localhost, once you're live.
- Turn on two-step login for your own Supabase, Expo, GitHub and Google accounts. Whoever gets into those gets past everything else.

## The website

```bash
npm test
```

```bash
npx expo export --platform web
```

Check that the pages still send their security headers. Serve the export in one terminal, and run the check in another:

```bash
npx expo serve --port 8081
```

```bash
node scripts/check-headers.mjs http://localhost:8081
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

## The iPhone app

iPhones can't install a file from a website the way Android phones can. Papyr has to go through Apple: TestFlight for testers, the App Store for everyone.

1. Once: join the Apple Developer Program at https://developer.apple.com/programs/. It is paid, and renews every year.

2. To check that the app still compiles, without an Apple account:

   ```bash
   npx eas-cli@latest build --platform ios --profile ios-simulator
   ```

   This one only runs in the simulator on a Mac with Xcode, never on a phone.

3. Build the real one and send it to App Store Connect. Run it yourself the first time, because it asks you to log in to Apple. Let Expo make and keep the certificates.

   ```bash
   npx eas-cli@latest build --platform ios --profile ios --auto-submit
   ```

4. In App Store Connect, open TestFlight and add yourself as a tester. Install Papyr on a real iPhone and check signing in, adding photos, closing and reopening, sharing a link, and deleting a test account.

5. Before sending it to App Store review:
   - Apple's guideline 4.8 asks apps that offer Google sign-in to offer an equally private choice too. Add Sign in with Apple, or leave Google out on iPhone.
   - Fill in the privacy answers, using the website's `/privacy` page as the policy address.
   - Add screenshots and a test account for the reviewer.

6. Once people can get it, change the lines on the website that say there is no iPhone version (`src/components/library/landing.tsx`) and "Free for Android" (`src/app/(tabs)/index.tsx`), then publish the website again.
