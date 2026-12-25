/**
 * The only scripts written straight into the page. app.config.js tells browsers to refuse any others, by the fingerprint of each,
 * so they live here, where both it and src/app/+html.tsx can read them.
 */

/** Runs before anything is drawn: people who already write here shouldn't see the front page flash by. See src/lib/arrival.ts. */
export const ARRIVE = `try{if(location.pathname==='/'&&(localStorage.getItem('papyr-in')==='1'||navigator.standalone||matchMedia('(display-mode: standalone)').matches))document.documentElement.classList.add('is-in')}catch(e){}`;

/** Keeps Papyr's own files, so it opens without a connection. The first visit loads them before the worker is awake, so it's told about them. */
export const WORKER = `if('serviceWorker'in navigator)addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').then(function(){return navigator.serviceWorker.ready}).then(function(r){r.active.postMessage(performance.getEntriesByType('resource').map(function(e){return e.name}))}).catch(function(){})})`;

/** Expo's own, exactly as it writes it. scripts/check-headers.mjs notices if an update changes it. */
export const EXPO = 'globalThis.__EXPO_ROUTER_HYDRATE__=true;';
