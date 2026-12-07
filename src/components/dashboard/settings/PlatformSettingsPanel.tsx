import { useState } from 'react';
import {
  Bell,
  Briefcase,
  Database,
  Palette,
  Plug,
  Shield,
  SlidersHorizontal,
  Target,
  User,
  Users,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../../context/LeadsContext';
import { DASHBOARD_NAV_META } from '../../../data/dashboardData';
import { SETTINGS_NAV_ITEMS } from '../../../data/settingsData';
import { SettingsTabId } from '../../../types/settings';
import { PageHeader } from '../PageHeader';
import {
  GeneralSettingsSection,
  ProfileSettingsSection,
  TeamManagementSection,
  WorkspaceSettingsSection,
} from './SettingsCoreSections';
import {
  IntegrationsSettingsSection,
  LeadManagementSettingsSection,
  NotificationsSettingsSection,
} from './SettingsOperationsSections';
import {
  AppearanceSettingsSection,
  DataManagementSettingsSection,
  SecuritySettingsSection,
} from './SettingsSystemSections';

const TAB_ICONS: Record<SettingsTabId, typeof SlidersHorizontal> = {
  general: SlidersHorizontal,
  profile: User,
  workspace: Briefcase,
  team: Users,
  'lead-management': Target,
  notifications: Bell,
  integrations: Plug,
  appearance: Palette,
  'data-management': Database,
  security: Shield,
};

export function PlatformSettingsPanel() {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('general');
  const { storageMode, supabaseStatus } = useLeadsWorkspace();
  const meta = DASHBOARD_NAV_META.settings;

  const badgeText =
    storageMode === 'supabase'
      ? 'Supabase Connected'
      : supabaseStatus === 'auth-required'
        ? 'Local Mode • Sign In for Supabase'
        : 'Local Workspace Mode';

  const renderSection = () => {
    switch (activeTab) {
      case 'general':
        return <GeneralSettingsSection />;
      case 'profile':
        return <ProfileSettingsSection />;
      case 'workspace':
        return <WorkspaceSettingsSection />;
      case 'team':
        return <TeamManagementSection />;
      case 'lead-management':
        return <LeadManagementSettingsSection />;
      case 'notifications':
        return <NotificationsSettingsSection />;
      case 'integrations':
        return <IntegrationsSettingsSection />;
      case 'appearance':
        return <AppearanceSettingsSection />;
      case 'data-management':
        return <DataManagementSettingsSection />;
      case 'security':
        return <SecuritySettingsSection />;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={meta.title}
        subtitle={meta.description}
        badgeText={badgeText}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Settings Navigation */}
        <aside
          aria-label="Platform settings sections"
          className="lg:col-span-3 rounded-2xl border border-[#e3e3e3] bg-white p-2.5 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)]"
        >
          <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0">
            {SETTINGS_NAV_ITEMS.map((item) => {
              const Icon = TAB_ICONS[item.id];
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`shrink-0 lg:w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0099ff]/10 text-[#0077ff] shadow-[inset_0_0_0_1px_rgba(0,153,255,0.22)]'
                      : 'text-[#575757] hover:bg-[#f4f6f8] hover:text-[#0d0d0d]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#0099ff]' : 'text-[#64748b]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Area */}
        <section className="lg:col-span-9 rounded-2xl border border-[#e3e3e3] bg-white p-5 sm:p-7 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] min-w-0">
          {renderSection()}
        </section>
      </div>
    </div>
  );
}
