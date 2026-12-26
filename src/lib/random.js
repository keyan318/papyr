/**
 * Stands in for the random numbers of Yjs's own library on phones, which otherwise wants a package Papyr doesn't have.
 * They only tell one device's changes from another's, and guard nothing secret. See metro.config.js.
 */
export const subtle = undefined;
export function getRandomValues(array) {
  if (globalThis.crypto?.getRandomValues) return globalThis.crypto.getRandomValues(array);
  const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return array;
}
