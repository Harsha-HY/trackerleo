import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  FileSpreadsheet,
  FileUp,
  LayoutDashboard,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Star,
  Users,
  X,
} from 'lucide-react';
import leoaxisLogo from '../../assets/leoaxis-logo.webp';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DashboardNavId } from '../../types/dashboard';
import { ProfileMenu } from './ProfileMenu';

interface SidebarProps {
  activeNav: DashboardNavId;
  onSelectNav: (nav: DashboardNavId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onExitDashboard: () => void;
}

const NAV_ITEMS: {
  id: DashboardNavId;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'pdf-import', label: 'PDF Import', icon: FileUp, adminOnly: true },
  { id: 'import-history', label: 'Import History', icon: FileSpreadsheet, adminOnly: true },
  { id: 'business-search', label: 'Business Search', icon: Search, adminOnly: true },
  { id: 'all-leads', label: 'All Leads', icon: Building2 },
  { id: 'priority-leads', label: 'Priority Leads', icon: Star },
  { id: 'outreach', label: 'Outreach', icon: MessageSquareText },
  { id: 'employees', label: 'Employees', icon: Users, adminOnly: true },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export function Sidebar({
  activeNav,
  onSelectNav,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onExitDashboard,
}: SidebarProps) {
  const { isAdmin } = useLeadsWorkspace();
  const visibleItems = NAV_ITEMS.filter((item) => isAdmin || !item.adminOnly);

  const renderNavContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-white border-r border-[#e3e3e3]">
        {/* Top Brand + Nav Links */}
        <div className="p-3.5 space-y-6">
          {/* Logo Header */}
          <div
            className={`flex items-center ${
              isCompact ? 'justify-center' : 'justify-between gap-2'
            } px-1.5 pt-1`}
          >
            <button
              type="button"
              onClick={onExitDashboard}
              title="Back to LeoAxis Landing Page"
              className="flex items-center gap-2.5 text-left cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-[#0099ff]"
            >
              <img
                src={leoaxisLogo}
                alt="LeoAxis logo"
                className="h-8 w-8 rounded-lg object-contain shrink-0"
                width={32}
                height={32}
              />
              {!isCompact && (
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display-leo text-[16px] font-bold uppercase tracking-[0.02em] text-[#0d0d0d]">
                      LeoAxis
                    </span>
                    <span className="rounded-full bg-[#0099ff]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0099ff]">
                      Lead AI
                    </span>
                  </div>
                  <p className="text-[11px] text-[#575757]">Intelligence Suite</p>
                </div>
              )}
            </button>

            {isMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation drawer"
                className="grid place-items-center h-9 w-9 rounded-full bg-[#f1f5f9] text-[#0d0d0d] hover:bg-[#e2e8f0] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Navigation Items */}
          <nav aria-label="Dashboard navigation" className="space-y-1">
            {!isCompact && (
              <p className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8a8a8a]">
                {isAdmin ? 'Admin Workspace' : 'Employee Workspace'}
              </p>
            )}
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectNav(item.id);
                    if (isMobile) onCloseMobile();
                  }}
                  title={isCompact ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative w-full flex items-center ${
                    isCompact ? 'justify-center px-2 py-2.5' : 'gap-3 px-3.5 py-2.5'
                  } rounded-xl text-[14px] font-medium transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-[#0099ff]/10 text-[#0077ff] shadow-[inset_0_0_0_1px_rgba(0,153,255,0.2)]'
                      : 'text-[#575757] hover:bg-[#f4f6f8] hover:text-[#0d0d0d]'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#0099ff]"
                    />
                  )}
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      isActive
                        ? 'text-[#0099ff]'
                        : 'text-[#64748b] group-hover:text-[#0d0d0d]'
                    }`}
                    aria-hidden="true"
                  />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Profile + Collapse Control */}
        <div className="p-3.5 border-t border-[#ececec] space-y-2.5">
          <ProfileMenu
            variant="sidebar"
            collapsed={isCompact}
            onNavigate={(nav) => {
              onSelectNav(nav);
              if (isMobile) onCloseMobile();
            }}
            onExitDashboard={onExitDashboard}
          />

          {!isMobile && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`w-full flex items-center ${
                isCompact ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-xl text-[12.5px] font-medium text-[#575757] hover:bg-[#f4f6f8] hover:text-[#0d0d0d] transition-colors cursor-pointer`}
            >
              {!isCompact && <span>Collapse sidebar</span>}
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop & Tablet Persistent Sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-300 ease-out ${
          collapsed ? 'w-[76px]' : 'w-[252px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Collapsible Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-2xl"
              aria-label="Mobile dashboard navigation"
            >
              {renderNavContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
