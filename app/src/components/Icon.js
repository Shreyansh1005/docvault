import Svg, { Circle, Path, Rect } from 'react-native-svg';

// Line icons drawn with react-native-svg (free, works on phone and web).
// Each entry returns the shapes inside a 24×24 box.
const ICONS = {
  home: () => <Path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  tree: () => (
    <>
      <Circle cx="12" cy="5" r="2.5" />
      <Circle cx="5" cy="19" r="2.5" />
      <Circle cx="19" cy="19" r="2.5" />
      <Path d="M12 7.5V12M12 12 6.5 17M12 12l5.5 5" />
    </>
  ),
  doc: () => <Path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5" />,
  user: () => (
    <>
      <Circle cx="12" cy="8" r="4" />
      <Path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  plus: () => <Path d="M12 5v14M5 12h14" />,
  scan: () => <Path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" />,
  calendar: () => (
    <>
      <Rect x="3" y="5" width="18" height="16" rx="2" />
      <Path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  bell: () => <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" />,
  search: () => (
    <>
      <Circle cx="11" cy="11" r="7" />
      <Path d="m20 20-3.5-3.5" />
    </>
  ),
  chevron: () => <Path d="m9 6 6 6-6 6" />,
  mail: () => (
    <>
      <Rect x="3" y="5" width="18" height="14" rx="2" />
      <Path d="m3 7 9 6 9-6" />
    </>
  ), 
  checkAll: () => <Path d="M2 13l4 4L16 7M12 15l2 2L22 7" />,
  play: () => <Path d="M7 4v16l13-8z" />,
  chart: () => <Path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  users: () => (
    <>
      <Circle cx="9" cy="8" r="3.5" />
      <Path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8" />
    </>
  ),
  lock: () => (
    <>
      <Rect x="4" y="11" width="16" height="10" rx="2" />
      <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  eye: () => (
    <>
      <Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <Circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: () => <Path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
  globe: () => (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  sun: () => (
    <>
      <Circle cx="12" cy="12" r="4" />
      <Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: () => <Path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  phone: () => (
    <>
      <Rect x="6" y="2" width="12" height="20" rx="2.5" />
      <Path d="M11 18h2" />
    </>
  ),
  logout: () => <Path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h11" />,
  arrowRight: () => <Path d="M5 12h14M13 6l6 6-6 6" />,
  check: () => <Path d="m5 12 5 5 9-10" />,
  shield: () => <Path d="M12 3 4 6v6c0 5 3.4 8.6 8 9.9 4.6-1.3 8-4.9 8-9.9V6zM9 12l2 2 4-4" />,
  back: () => <Path d="m15 6-6 6 6 6" />,
  x: () => <Path d="M6 6l12 12M18 6 6 18" />,
  edit: () => <Path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  trash: () => <Path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  userPlus: () => (
    <>
      <Circle cx="10" cy="8" r="4" />
      <Path d="M3 21a7 7 0 0 1 14 0M19 8v6M16 11h6" />
    </>
  ),
  send: () => <Path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />,
  crown: () => <Path d="m3 8 4 4 5-7 5 7 4-4-2 11H5zM5 19h14" />,
  drop: () => <Path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />,
  filter: () => <Path d="M4 5h16M7 12h10M10 19h4" />,
  upload: () => <Path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />,
  download: () => <Path d="M12 4v12M7 11l5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />,
  camera: () => (
    <>
      <Path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <Circle cx="12" cy="13.5" r="3.5" />
    </>
  ),
  file: () => <Path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4" />,
};

export default function Icon({ name, size = 22, color = '#000', strokeWidth = 2 }) {
  const draw = ICONS[name];
  if (!draw) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {draw()}
    </Svg>
  );
}