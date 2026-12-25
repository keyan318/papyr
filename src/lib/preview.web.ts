import type { Media } from '@/lib/model';

const MAX_WIDTH = 1400;

/** The first picture of a video, held still so it can be drawn. */
function firstFrame(uri: string) {
  return new Promise<HTMLVideoElement>((resolve, reject) => {
    const video = document.createElement('video');
    const late = setTimeout(() => reject(new Error('The video took too long to open')), 15000);
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    // Safari only draws a frame it has been sent to.
    video.onloadeddata = () => (video.currentTime = Math.min(0.1, video.duration / 2 || 0));
    video.onseeked = () => {
      clearTimeout(late);
      resolve(video);
    };
    video.onerror = () => {
      clearTimeout(late);
      reject(new Error('The video could not be opened'));
    };
    video.src = uri;
    video.load();
  });
}

/** Draws a page-sized JPEG of a photo, or of a video's opening frame, and returns its temporary address. */
export async function makePreview(m: Media): Promise<string> {
  let source: HTMLImageElement | HTMLVideoElement;
  if (m.kind === 'photo') {
    source = new Image();
    source.src = m.uri;
    await source.decode();
  } else source = await firstFrame(m.uri);
  const [w, h] = source instanceof HTMLImageElement ? [source.naturalWidth, source.naturalHeight] : [source.videoWidth, source.videoHeight];
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(w, MAX_WIDTH);
  canvas.height = Math.round((canvas.width * h) / w);
  const pen = canvas.getContext('2d')!;
  // A see-through picture lies on white paper, not on black.
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.8));
  if (!blob) throw new Error('The picture could not be drawn');
  return URL.createObjectURL(blob);
}
