import { Dimensions, useWindowDimensions } from 'react-native';

import { useReader } from './store';

/** The space between the menu's dark frame and the page set into it. */
export const FRAME = 10;

/**
 * Tablets, laptops and desktops get a menu down the left and pages laid out in cards. Phones don't, even on their side.
 * The screen itself is measured too, because a keyboard makes the window shorter but not the device smaller.
 */
export function useWide() {
  const { width } = useWindowDimensions();
  const slim = !!useReader().slimMenu;
  const screen = Dimensions.get('screen');
  const wide = width >= 740 && Math.min(screen.width, screen.height) >= 600;
  const roomy = width >= 1100;
  const side = slim ? 78 : roomy ? 248 : 222;
  const edge = roomy ? 36 : 24;
  /** How wide the cards can be, all together. The last few points are for a scroll bar. */
  const room = Math.min(width - side - FRAME - edge * 2 - 16, 1240);
  /** Room for two cards next to each other. */
  const beside = room >= 700;
  return { wide, slim, side, edge, room, beside };
}
