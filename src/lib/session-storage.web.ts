/** Browsers have their own; there is none while the page is rendered on the server. */
export const sessionStorage = typeof window === 'undefined' ? undefined : window.localStorage;
