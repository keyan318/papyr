import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { createVideoPlayer } from 'expo-video';

import type { Media } from '@/lib/model';

const MAX_WIDTH = 1400;

/** Writes a page-sized JPEG of a photo, or of a video's opening frame, and returns its temporary path. */
export async function makePreview(m: Media): Promise<string> {
  const shrink = async (source: Parameters<typeof ImageManipulator.manipulate>[0]) => {
    const work = ImageManipulator.manipulate(source);
    if (m.width > MAX_WIDTH) work.resize({ width: MAX_WIDTH });
    const image = await work.renderAsync();
    return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri;
  };
  if (m.kind === 'photo') return shrink(m.uri);
  const player = createVideoPlayer(m.uri);
  try {
    const [frame] = await player.generateThumbnailsAsync(0);
    return await shrink(frame);
  } finally {
    player.release();
  }
}
