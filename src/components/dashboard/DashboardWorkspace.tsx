import { useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { checkBackendHealth } from '../../services/businessSearchApi';
import { DashboardNavId } from '../../types/dashboard';
import { AllLeadsPanel } from './AllLeadsPanel';
import { AnalyticsPanel } from './AnalyticsPanel';
import { AppLayout } from './AppLayout';
import { BusinessSearchPanel } from './BusinessSearchPanel';
import { EmployeesPanel } from './EmployeesPanel';
import { OutreachManagementPanel } from './OutreachManagementPanel';
import { OverviewDashboard } from './OverviewDashboard';
import { PdfImportHistoryPanel } from './PdfImportHistoryPanel';
import { PdfImportPanel } from './PdfImportPanel';
import { PriorityLeadsPanel } from './PriorityLeadsPanel';

interface DashboardWorkspaceProps {
  onExitDashboard: () => void;
}

const ADMIN_ONLY_NAVS = new Set<DashboardNavId>([
  'pdf-import',
  'import-history',
  'business-search',
  'employees',
]);

export function DashboardWorkspace({ onExitDashboard }: DashboardWorkspaceProps) {
  const [activeNav, setActiveNav] = useState<DashboardNavId>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [inspectedEmployeeId, setInspectedEmployeeId] = useState<string | null>(null);
  const [openAddEmployeeTrigger, setOpenAddEmployeeTrigger] = useState(0);
  const { isLoading, syncError, isAdmin, refreshWorkspaceData } = useLeadsWorkspace();

  useEffect(() => {
    void checkBackendHealth();
  }, []);

  useEffect(() => {
    if (!isAdmin && ADMIN_ONLY_NAVS.has(activeNav)) {
      setActiveNav('overview');
    }
  }, [isAdmin, activeNav]);

  const handleOpenAddEmployee = () => {
    if (!isAdmin) return;
    setInspectedEmployeeId(null);
    setActiveNav('employees');
    setOpenAddEmployeeTrigger((c) => c + 1);
  };

  const handleInspectEmployee = (employeeId: string) => {
    if (!isAdmin) return;
    setInspectedEmployeeId(employeeId);
    setActiveNav('employees');
  };

  const renderPanel = () => {
    const safeNav = !isAdmin && ADMIN_ONLY_NAVS.has(activeNav) ? 'overview' : activeNav;
    switch (safeNav) {
      case 'overview':
        return (
          <OverviewDashboard
            globalSearch={globalSearch}
            onGoToBusinessSearch={() => setActiveNav(isAdmin ? 'business-search' : 'all-leads')}
            onNavigate={setActiveNav}
            onAddEmployee={handleOpenAddEmployee}
            onInspectEmployee={handleInspectEmployee}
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
            onGoToBusinessSearch={() => setActiveNav(isAdmin ? 'business-search' : 'outreach')}
            onAddEmployee={handleOpenAddEmployee}
          />
        );
      case 'priority-leads':
        return (
          <PriorityLeadsPanel
            globalSearch={globalSearch}
            onGoToBusinessSearch={() => setActiveNav(isAdmin ? 'business-search' : 'all-leads')}
          />
        );
      case 'outreach':
        return (
          <OutreachManagementPanel
            globalSearch={globalSearch}
            onGoToBusinessSearch={() => setActiveNav(isAdmin ? 'business-search' : 'all-leads')}
          />
        );
      case 'employees':
        return (
          <EmployeesPanel
            onNavigate={setActiveNav}
            initialSelectedEmployeeId={inspectedEmployeeId}
            openAddTrigger={openAddEmployeeTrigger}
            onClearInitialSelection={() => setInspectedEmployeeId(null)}
          />
        );
      case 'analytics':
        return <AnalyticsPanel />;
    }
  };

  return (
    <AppLayout
      activeNav={activeNav}
      onSelectNav={(nav) => {
        if (nav !== 'employees') {
          setInspectedEmployeeId(null);
        }
        setActiveNav(nav);
      }}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      onAddEmployee={isAdmin ? handleOpenAddEmployee : undefined}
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
