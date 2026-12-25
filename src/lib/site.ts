const REPO = 'https://github.com/keyan318/papyr';

/** Always the newest release. The file must be named papyr.apk each time; see RELEASE.md. */
export const APK = `${REPO}/releases/latest/download/papyr.apk`;
export const CONTACT = `${REPO}/issues`;

/** Browsers known to pass a finished download to Android's installer. Brave calls itself Chrome. */
const PLAIN = /^Mozilla\/5\.0 \(Linux; Android [^)]*\) AppleWebKit\/[\d.]+ \(KHTML, like Gecko\) Chrome\/[\d.]+ (Mobile )?Safari\/[\d.]+$/;

/**
 * Whether this is an Android phone in some other browser. The ones inside chat apps, and some that come with phones,
 * open the download in a file viewer that can't install it.
 */
export const needsChrome = (agent: string) => /Android/.test(agent) && !PLAIN.test(agent) && !/Firefox|SamsungBrowser|EdgA/.test(agent);

/** Opens the website again in Chrome, or downloads right here if the phone has no Chrome. */
export const inChrome = (host: string) => `intent://${host}/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(APK)};end`;
