/** Bytes reach the book as text, the only thing that can cross into it on a phone. */
export function toText(bytes: Uint8Array) {
  let all = '';
  for (let i = 0; i < bytes.length; i += 8192) all += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(all);
}

export const toBytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
