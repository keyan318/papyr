import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { ink, muted, sheet } from '@/lib/colors';

type Props = { on: boolean };

const line = (on: boolean) => ({ width: 26, height: 26, viewBox: '0 0 26 26', fill: on ? ink : 'none', stroke: on ? ink : muted, strokeWidth: 1.7, strokeLinejoin: 'round', strokeLinecap: 'round' }) as const;

/** Outlined at rest, filled in where you are. */
export function HomeIcon({ on }: Props) {
  return (
    <Svg {...line(on)}>
      <Path d="M4.5 11.4 13 4.5l8.500 6.900V21a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z" />
      <Path d="M10.500 22v-5a2.500 2.500 0 0 1 5 0v5" fill={on ? sheet : 'none'} />
    </Svg>
  );
}

export function ShelfIcon({ on }: Props) {
  return (
    <Svg {...line(on)}>
      <Rect x={4} y={5} width={4.6} height={14.5} rx={1} />
      <Rect x={10.4} y={7.5} width={4.6} height={12} rx={1} />
      <Path d="m17 8 3.600-1 3 11.600-3.600 1z" />
      <Path d="M3 22.500h20.500" />
    </Svg>
  );
}

export function ProfileIcon({ on }: Props) {
  return (
    <Svg {...line(on)}>
      <Circle cx={13} cy={8.6} r={4.1} />
      <Path d="M4.800 22c.5-4.600 3.700-7 8.200-7s7.700 2.400 8.200 7z" />
    </Svg>
  );
}
