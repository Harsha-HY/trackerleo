import { useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DashboardNavId } from '../../types/dashboard';
import { AllLeadsPanel } from './AllLeadsPanel';
import { AnalyticsPanel } from './AnalyticsPanel';
import { AppLayout } from './AppLayout';
import { BusinessSearchPanel } from './BusinessSearchPanel';
import { OutreachManagementPanel } from './OutreachManagementPanel';
import { OverviewDashboard } from './OverviewDashboard';
import { PdfImportHistoryPanel } from './PdfImportHistoryPanel';
import { PdfImportPanel } from './PdfImportPanel';
import { PriorityLeadsPanel } from './PriorityLeadsPanel';
import { SupabaseAuthCard } from './SupabaseAuthCard';
import { PlatformSettingsPanel } from './settings/PlatformSettingsPanel';

interface DashboardWorkspaceProps {
  onExitDashboard: () => void;
}

export function DashboardWorkspace({ onExitDashboard }: DashboardWorkspaceProps) {
  const [activeNav, setActiveNav] = useState<DashboardNavId>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const { isLoading, syncError, refreshWorkspaceData } = useLeadsWorkspace();

  const renderPanel = () => {
    switch (activeNav) {
      case 'overview':
        return (
          <OverviewDashboard
            globalSearch={globalSearch}
            onGoToBusinessSearch={() => setActiveNav('business-search')}
          />
        );
      case 'pdf-import':
        return <PdfImportPanel onNavigate={setActiveNav} />;
      case 'import-history':
        return <PdfImportHistoryPanel onNavigate={setActiveNav} />;
      case 'business-search':
        return <BusinessSearchPanel />;
      case 'all-leads':
        return (
          <AllLeadsPanel
            globalSearch={globalSearch}
            onGoToBusinessSearch={() => setActiveNav('business-search')}
          />
        );
      case 'priority-leads':
        return (
          <PriorityLeadsPanel
            globalSearch={globalSearch}
            onGoToBusinessSearch={() => setActiveNav('business-search')}
          />
        );
      case 'outreach':
        return (
          <OutreachManagementPanel
            globalSearch={globalSearch}
            onGoToBusinessSearch={() => setActiveNav('business-search')}
          />
        );
      case 'analytics':
        return <AnalyticsPanel />;
      case 'settings':
        return <PlatformSettingsPanel />;
    }
  };

  return (
    <AppLayout
      activeNav={activeNav}
      onSelectNav={setActiveNav}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      onExitDashboard={onExitDashboard}
    >
      {syncError && (
        <div
          role="alert"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{syncError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refreshWorkspaceData()}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-rose-200 px-3 py-1 text-[12px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <SupabaseAuthCard />

      {isLoading ? (
        <div className="rounded-3xl border border-[#e3e3e3] bg-white p-12 text-center space-y-3">
          <Loader2
            className="mx-auto h-7 w-7 animate-spin text-[#0099ff]"
            aria-hidden="true"
          />
          <p className="text-[14px] font-medium text-[#0d0d0d]">
            Loading workspace data...
          </p>
        </div>
      ) : (
        renderPanel()
      )}
    </AppLayout>
  );
}
