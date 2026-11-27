import Svg, { Path } from 'react-native-svg';

interface IconProps {
  size: number;
  color: string;
}

export function ShuffleIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 7h3.2c1.4 0 2.6.7 3.4 1.9l4.8 7.2c.8 1.2 2 1.9 3.4 1.9H21"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M17.5 14.5L21 18l-3.5 3.5"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M3 18h3.2c1.4 0 2.6-.7 3.4-1.9l.8-1.2M13.6 10.1l.8-1.2C15.2 7.7 16.4 7 17.8 7H21"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M17.5 3.5L21 7l-3.5 3.5"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PlayIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 4.8c0-1.1 1.2-1.8 2.2-1.2l11.4 7.2c.9.6.9 1.9 0 2.4L8.7 20.4c-1 .6-2.2-.1-2.2-1.2V4.8z"
        fill={color}
      />
    </Svg>
  );
}

export function PlusIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5v14M5 12h14"
        stroke={color}
        strokeWidth={2.3}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function LosslessIcon({ size, color }: IconProps) {
  const width = Math.round(size * 1.45);
  return (
    <Svg width={width} height={size} viewBox="0 0 26 16" fill="none">
      <Path
        d="M1.5 11.5C3.5 11.5 4.2 3.5 6.5 3.5C8.8 3.5 9.5 12.5 11.8 12.5C14.1 12.5 14.8 3.5 17.1 3.5C19.4 3.5 20.1 11.5 22.1 11.5"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Path
        d="M4.2 11.5C6.2 11.5 6.9 3.5 9.2 3.5C11.5 3.5 12.2 12.5 14.5 12.5C16.8 12.5 17.5 3.5 19.8 3.5C22.1 3.5 22.8 11.5 24.8 11.5"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeOpacity={0.75}
      />
    </Svg>
  );
}
