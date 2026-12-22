import { CSSProperties, ReactNode, useState } from 'react';
import { usePlatformSettings } from '../../context/SettingsContext';
import { DashboardNavId } from '../../types/dashboard';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

interface AppLayoutProps {
  activeNav: DashboardNavId;
  onSelectNav: (nav: DashboardNavId) => void;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  onAddEmployee?: () => void;
  onExitDashboard: () => void;
  children: ReactNode;
}

export function AppLayout({
  activeNav,
  onSelectNav,
  globalSearch,
  onGlobalSearchChange,
  onAddEmployee,
  onExitDashboard,
  children,
}: AppLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const { settings, resolvedTheme, activeThemePreset, customFontColor } =
    usePlatformSettings();

  const themeVars = {
    '--la-bg': activeThemePreset.bg,
    '--la-surface': activeThemePreset.surface,
    '--la-surface-2': activeThemePreset.surface2,
    '--la-border': activeThemePreset.border,
    '--la-text': customFontColor || activeThemePreset.text,
    '--la-muted': activeThemePreset.muted,
    '--la-accent': activeThemePreset.accent,
    '--la-accent-fg': activeThemePreset.accentFg,
    '--la-hover': activeThemePreset.hoverBg,
  } as CSSProperties;

  return (
    <div
      data-dashboard-shell={activeThemePreset.id}
      data-dashboard-theme={resolvedTheme}
      data-dashboard-density={settings.appearance.density}
      style={themeVars}
      className="min-h-screen flex bg-[#f6f8fb] text-[#0d0d0d] transition-colors duration-200"
    >
      <Sidebar
        activeNav={activeNav}
        onSelectNav={onSelectNav}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onExitDashboard={onExitDashboard}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar
          activeNav={activeNav}
          onSelectNav={onSelectNav}
          globalSearch={globalSearch}
          onGlobalSearchChange={onGlobalSearchChange}
          onOpenMobileSidebar={() => setMobileDrawerOpen(true)}
          onAddEmployee={onAddEmployee}
          onExitDashboard={onExitDashboard}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="mx-auto max-w-[1380px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
