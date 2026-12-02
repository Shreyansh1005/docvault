// Design tokens: every colour, size and radius the app uses, in one place.
// Two palettes with the SAME keys: screens ask for colors.card and get
// white in light mode or a glassy green in dark mode, without knowing which.

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 };

// Shared by both modes: the emerald brand
export const brand = {
  band: ['#0C6B52', '#053D30'], // the dark green header band (gradient stops)
  buttonTop: '#34D399',
  buttonBottom: '#059669',
  buttonEdge: '#036246', // the darker "side" under a raised button
  mint: '#6EE7B7',
  emerald: '#10B981',
  deep: '#047857',
  amberTop: '#FCD34D',
  amber: '#F59E0B',
  amberEdge: '#B45309',
  coral: '#EF4444',
  coralLight: '#FCA5A5',
  coralEdge: '#991B1B',
  onBand: '#FFFFFF',
  onBandMuted: '#BFE9D8',
};

export const light = {
  bg: '#F1F8F4',
  card: '#FFFFFF',
  cardBorder: '#D3E6DD',
  text: '#0B2A21',
  muted: '#3F5E53',
  border: '#D3E6DD',
  primary: '#047857', // links, active tab, focused input
  focus: '#10B981',
  inputBg: '#FFFFFF',
  tile: '#FFFFFF',
  tileEdge: '#C3DDD1',
  hero: ['#FFFFFF', '#FFFFFF'],
  heroEdge: '#C3DDD1',
  tabBg: '#FFFFFF',
  segment: '#DDEFE6',
  segmentActive: '#FFFFFF',
  red: { bg: '#FDE2E2', fg: '#991B1B' },
  amber: { bg: '#FEF3C7', fg: '#7A4B00' },
  green: { bg: '#DDEFE6', fg: '#065F46' },
  danger: '#B42318',
  dangerSoft: '#FDECEC',
  successSoft: '#DDEFE6',
  success: '#065F46',
  infoSoft: '#E6F4EE',
  info: '#065F46',
  skeleton: '#E3EFE9',
};

export const dark = {
  bg: '#03241D',
  card: 'rgba(255,255,255,0.05)',
  cardBorder: 'rgba(110,231,183,0.16)',
  text: '#FFFFFF',
  muted: '#9ED9C2',
  border: 'rgba(110,231,183,0.18)',
  primary: '#6EE7B7',
  focus: '#34D399',
  inputBg: 'rgba(255,255,255,0.06)',
  tile: 'rgba(255,255,255,0.07)',
  tileEdge: '#011A14',
  hero: ['rgba(16,185,129,0.30)', 'rgba(5,61,48,0.65)'],
  heroEdge: 'rgba(6,78,59,0.95)',
  tabBg: '#052E25',
  segment: 'rgba(255,255,255,0.07)',
  segmentActive: 'rgba(110,231,183,0.18)',
  red: { bg: 'rgba(239,68,68,0.18)', fg: '#FCA5A5' },
  amber: { bg: 'rgba(245,158,11,0.18)', fg: '#FCD34D' },
  green: { bg: 'rgba(16,185,129,0.2)', fg: '#6EE7B7' },
  danger: '#FCA5A5',
  dangerSoft: 'rgba(239,68,68,0.15)',
  successSoft: 'rgba(16,185,129,0.18)',
  success: '#6EE7B7',
  infoSoft: 'rgba(110,231,183,0.12)',
  info: '#A7F3D0',
  skeleton: 'rgba(255,255,255,0.08)',
};

// Document status → which colour set to use
export const statusTone = { expired: 'red', expiring: 'amber', upcoming: 'green', valid: 'green', none: 'green' };