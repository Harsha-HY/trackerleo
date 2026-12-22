import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { DEFAULT_PLATFORM_SETTINGS } from '../data/settingsData';
import { DashboardThemePreset, resolveThemePreset } from '../data/themePresets';
import { PlatformSettingsState } from '../types/settings';

const SETTINGS_STORAGE_KEY = 'leoaxis_platform_settings_v1';

function loadStoredSettings(): PlatformSettingsState {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_PLATFORM_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PlatformSettingsState>;
    return {
      general: { ...DEFAULT_PLATFORM_SETTINGS.general, ...(parsed.general ?? {}) },
      profile: { ...DEFAULT_PLATFORM_SETTINGS.profile, ...(parsed.profile ?? {}) },
      workspace: { ...DEFAULT_PLATFORM_SETTINGS.workspace, ...(parsed.workspace ?? {}) },
      leadManagement: {
        ...DEFAULT_PLATFORM_SETTINGS.leadManagement,
        ...(parsed.leadManagement ?? {}),
      },
      notifications: {
        ...DEFAULT_PLATFORM_SETTINGS.notifications,
        ...(parsed.notifications ?? {}),
      },
      appearance: {
        ...DEFAULT_PLATFORM_SETTINGS.appearance,
        ...(parsed.appearance ?? {}),
      },
    };
  } catch {
    return DEFAULT_PLATFORM_SETTINGS;
  }
}

function saveStoredSettings(settings: PlatformSettingsState): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

interface SettingsContextValue {
  settings: PlatformSettingsState;
  resolvedTheme: 'light' | 'dark';
  activeThemePreset: DashboardThemePreset;
  customFontColor: string;
  updateSettingsSection: <K extends keyof PlatformSettingsState>(
    section: K,
    value: PlatformSettingsState[K]
  ) => void;
  resetAllSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<PlatformSettingsState>(() => loadStoredSettings());
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    saveStoredSettings(settings);
  }, [settings]);

  const activeThemePreset = useMemo(
    () => resolveThemePreset(settings.appearance.theme, systemDark),
    [settings.appearance.theme, systemDark]
  );

  const resolvedTheme: 'light' | 'dark' = activeThemePreset.mode;
  const customFontColor = (settings.appearance.fontColor ?? '').trim();

  const updateSettingsSection = <K extends keyof PlatformSettingsState>(
    section: K,
    value: PlatformSettingsState[K]
  ) => {
    setSettings((prev) => ({
      ...prev,
      [section]: value,
    }));
  };

  const resetAllSettings = () => {
    setSettings(DEFAULT_PLATFORM_SETTINGS);
  };

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      resolvedTheme,
      activeThemePreset,
      customFontColor,
      updateSettingsSection,
      resetAllSettings,
    }),
    [settings, resolvedTheme, activeThemePreset, customFontColor]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function usePlatformSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('usePlatformSettings must be used inside a SettingsProvider');
  }
  return ctx;
}
