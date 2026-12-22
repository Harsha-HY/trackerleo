import { ThemePreference } from '../types/settings';

export interface DashboardThemePreset {
  id: Exclude<ThemePreference, 'light' | 'dark' | 'system'>;
  name: string;
  tagline: string;
  mode: 'dark' | 'light';
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentFg: string;
  hoverBg: string;
}

export const DASHBOARD_THEME_PRESETS: DashboardThemePreset[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Black',
    tagline: 'Matte black with warm brass accent',
    mode: 'dark',
    bg: '#0a0a0b',
    surface: '#131315',
    surface2: '#1c1c1f',
    border: '#28282d',
    text: '#f4f4f5',
    muted: '#9f9fa8',
    accent: '#d4a24c',
    accentFg: '#0a0a0b',
    hoverBg: '#1e1e22',
  },
  {
    id: 'stealth',
    name: 'Pitch Monochrome',
    tagline: 'Pure black & crisp studio white',
    mode: 'dark',
    bg: '#000000',
    surface: '#0e0e0f',
    surface2: '#18181b',
    border: '#26262a',
    text: '#fafafa',
    muted: '#a1a1aa',
    accent: '#ffffff',
    accentFg: '#09090b',
    hoverBg: '#1c1c1f',
  },
  {
    id: 'espresso',
    name: 'Warm Espresso',
    tagline: 'Deep walnut-black with copper tone',
    mode: 'dark',
    bg: '#110e0c',
    surface: '#1b1613',
    surface2: '#251f1a',
    border: '#342b24',
    text: '#f5efe6',
    muted: '#a89d8e',
    accent: '#cc7a43',
    accentFg: '#ffffff',
    hoverBg: '#27201b',
  },
  {
    id: 'forest',
    name: 'Charcoal & Forest',
    tagline: 'Dark slate-pine with muted emerald',
    mode: 'dark',
    bg: '#0c110f',
    surface: '#141c19',
    surface2: '#1c2622',
    border: '#27352f',
    text: '#ecf3ef',
    muted: '#93a69d',
    accent: '#2f9b6f',
    accentFg: '#ffffff',
    hoverBg: '#1d2924',
  },
  {
    id: 'ivory',
    name: 'Graphite & Ivory',
    tagline: 'Clean architectural paper & ink',
    mode: 'light',
    bg: '#f6f6f4',
    surface: '#ffffff',
    surface2: '#f0f0ec',
    border: '#e2e1da',
    text: '#141413',
    muted: '#5e5b54',
    accent: '#141413',
    accentFg: '#ffffff',
    hoverBg: '#f2f1ec',
  },
  {
    id: 'sand',
    name: 'Sand & Terracotta',
    tagline: 'Warm linen paper with burnt sienna',
    mode: 'light',
    bg: '#f4eee6',
    surface: '#fcfaf7',
    surface2: '#ece4d8',
    border: '#dcd1c2',
    text: '#1f1a17',
    muted: '#6e6357',
    accent: '#9a3b1f',
    accentFg: '#ffffff',
    hoverBg: '#eee6da',
  },
];

export const FONT_COLOR_SWATCHES: { id: string; label: string; value: string }[] = [
  { id: 'auto', label: 'Theme Default', value: '' },
  { id: 'pure-white', label: 'Crisp White', value: '#f8fafc' },
  { id: 'silver', label: 'Soft Silver', value: '#d4d4d8' },
  { id: 'cream', label: 'Warm Cream', value: '#f5efe6' },
  { id: 'gold', label: 'Warm Gold', value: '#e2b561' },
  { id: 'sage', label: 'Muted Sage', value: '#9fd3b8' },
  { id: 'ink', label: 'Jet Black', value: '#0a0a0a' },
  { id: 'slate', label: 'Deep Slate', value: '#334155' },
  { id: 'umber', label: 'Warm Brown', value: '#3b2f26' },
];

export function resolveThemePreset(
  pref: ThemePreference,
  systemDark: boolean
): DashboardThemePreset {
  if (pref === 'system') {
    return DASHBOARD_THEME_PRESETS.find((p) => p.id === (systemDark ? 'obsidian' : 'ivory'))!;
  }
  if (pref === 'dark') {
    return DASHBOARD_THEME_PRESETS.find((p) => p.id === 'obsidian')!;
  }
  if (pref === 'light') {
    return DASHBOARD_THEME_PRESETS.find((p) => p.id === 'ivory')!;
  }
  return (
    DASHBOARD_THEME_PRESETS.find((p) => p.id === pref) ??
    DASHBOARD_THEME_PRESETS[0]
  );
}
