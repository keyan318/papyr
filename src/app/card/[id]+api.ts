import { drawCard } from '@/lib/card';
import { fileUrl, pictureName, readShared } from '@/lib/shared';

/** The cover of a shared journal as a picture, for the preview a chat shows under its link. */
export async function GET(_request: Request, { id }: Record<string, string>) {
  const edition = await readShared(id).catch(() => undefined);
  if (edition === undefined) return new Response('Try again in a moment.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  if (!edition) return new Response('This journal isn’t shared any more.', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const own = edition.cover?.photo;
  const file = own && (await fetch(fileUrl(id, pictureName(own.id))).catch(() => null));
  const photo = file?.ok ? new Uint8Array(await file.arrayBuffer()) : undefined;
  // Kept for no longer than an hour, so it's gone soon after a journal stops being shared.
  return new Response(drawCard(edition, photo) as BodyInit, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600, s-maxage=3600' } });
}
