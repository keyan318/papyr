import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { ink, muted, sheet } from '@/lib/colors';

export type IconProps = { on: boolean; /** The outline, where the usual one wouldn't show. */ color?: string };

const line = (on: boolean, color = on ? ink : muted) => ({ width: 26, height: 26, viewBox: '0 0 26 26', fill: on ? ink : 'none', stroke: color, strokeWidth: 1.7, strokeLinejoin: 'round', strokeLinecap: 'round' }) as const;

/** Outlined at rest, filled in where you are. */
export function HomeIcon({ on, color }: IconProps) {
  return (
    <Svg {...line(on, color)}>
      <Path d="M4.5 11.4 13 4.5l8.500 6.900V21a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z" />
      <Path d="M10.500 22v-5a2.500 2.500 0 0 1 5 0v5" fill={on ? sheet : 'none'} />
    </Svg>
  );
}

export function ShelfIcon({ on, color }: IconProps) {
  return (
    <Svg {...line(on, color)}>
      <Rect x={4} y={5} width={4.6} height={14.5} rx={1} />
      <Rect x={10.4} y={7.5} width={4.6} height={12} rx={1} />
      <Path d="m17 8 3.600-1 3 11.600-3.600 1z" />
      <Path d="M3 22.500h20.500" />
    </Svg>
  );
}

export function ProfileIcon({ on, color }: IconProps) {
  return (
    <Svg {...line(on, color)}>
      <Circle cx={13} cy={8.6} r={4.1} />
      <Path d="M4.800 22c.5-4.600 3.700-7 8.200-7s7.700 2.400 8.200 7z" />
    </Svg>
  );
}

/** Two sliders. */
export function SettingsIcon({ on, color }: IconProps) {
  return (
    <Svg {...line(on, color)}>
      <Path d="M3.5 8.5h10M19.500 8.5h3M3.5 17.5h3M12.500 17.5h10" />
      <Circle cx={16.5} cy={8.5} r={3} />
      <Circle cx={9.5} cy={17.5} r={3} />
    </Svg>
  );
}

/** A page with its menu down the side. */
export function MenuIcon({ color }: { color: string }) {
  return (
    <Svg {...line(false, color)}>
      <Rect x={3.500} y={5} width={19} height={16} rx={3} />
      <Path d="M10 5v16" />
    </Svg>
  );
}

/** An open book. */
export function GuideIcon({ on, color }: IconProps) {
  return (
    <Svg {...line(on, color)}>
      <Path d="M13 7.500C10.500 5.800 7.200 5.200 3.500 5.500v14c3.700-.3 7 .3 9.500 2 2.500-1.700 5.800-2.300 9.500-2v-14c-3.700-.3-7 .3-9.500 2z" />
      <Path d="M13 7.500v14" stroke={on ? sheet : color} />
    </Svg>
  );
}
