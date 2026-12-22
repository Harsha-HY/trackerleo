import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ChevronRight, HelpCircle, Menu, Search, UserPlus, X } from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DASHBOARD_NAV_META } from '../../data/dashboardData';
import { DashboardNavId } from '../../types/dashboard';
import { NotificationMenu } from './NotificationMenu';
import { ProfileMenu } from './ProfileMenu';
import { ThemeCustomizerMenu } from './ThemeCustomizerMenu';

interface TopbarProps {
  activeNav: DashboardNavId;
  onSelectNav: (nav: DashboardNavId) => void;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  onOpenMobileSidebar: () => void;
  onAddEmployee?: () => void;
  onExitDashboard: () => void;
}

export function Topbar({
  activeNav,
  onSelectNav,
  globalSearch,
  onGlobalSearchChange,
  onOpenMobileSidebar,
  onAddEmployee,
  onExitDashboard,
}: TopbarProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  const helpRef = useRef<HTMLDivElement | null>(null);
  const { isAdmin, currentUserName } = useLeadsWorkspace();
  const meta = DASHBOARD_NAV_META[activeNav];

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (helpRef.current && !helpRef.current.contains(e.target as Node)) {
        setHelpOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHelpOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-[#e3e3e3] bg-white/85 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 h-16">
        {/* Left: Mobile Trigger + Title & Breadcrumb */}
        <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="md:hidden grid place-items-center h-9 w-9 rounded-xl border border-[#e3e3e3] bg-white text-[#0d0d0d] hover:bg-[#f4f6f8] shrink-0 cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-[11.5px] text-[#575757]">
              <span className="hidden sm:inline">LeoAxis Workspace</span>
              <ChevronRight
                className="hidden sm:inline h-3 w-3 text-[#a3a3a3] shrink-0"
                aria-hidden="true"
              />
              <span className="font-medium text-[#0099ff] truncate">{meta.breadcrumb}</span>
            </div>
            <h1 className="font-display-leo text-[15px] sm:text-[18px] font-semibold text-[#0d0d0d] truncate leading-tight">
              {meta.title}
            </h1>
          </div>
        </div>

        {/* Right: Global Search + Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Global Search Field */}
          <div className="relative hidden sm:block w-[220px] lg:w-[270px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8a8a8a]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => onGlobalSearchChange(e.target.value)}
              placeholder="Search leads by name, city or sector..."
              aria-label="Global workspace search"
              className="w-full rounded-full border border-[#e3e3e3] bg-[#f8fafc] pl-8 pr-8 py-1.5 text-[13px] text-[#0d0d0d] placeholder:text-[#8a8a8a] focus:border-[#0099ff] focus:bg-white focus:outline-none transition-colors"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => onGlobalSearchChange('')}
                aria-label="Clear global search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a8a8a] hover:text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <ThemeCustomizerMenu />

          <NotificationMenu />

          {isAdmin && onAddEmployee && (
            <button
              type="button"
              onClick={onAddEmployee}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-3.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Employee</span>
            </button>
          )}

          {/* Help Icon + Popover */}
          <div ref={helpRef} className="relative">
            <button
              type="button"
              onClick={() => setHelpOpen((prev) => !prev)}
              aria-expanded={helpOpen}
              aria-label="Workspace help and demo guide"
              className="grid place-items-center h-9 w-9 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f7f8fa] text-[#575757] hover:text-[#0d0d0d] transition-colors cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </button>

            <AnimatePresence>
              {helpOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl border border-[#e3e3e3] bg-white p-4 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.2)]"
                >
                  <p className="text-[13px] font-semibold text-[#0d0d0d]">
                    {isAdmin ? 'Admin Workspace Guide' : `${currentUserName} • Employee Guide`}
                  </p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-[#575757]">
                    {isAdmin
                      ? 'Upload PDFs, create employee accounts, assign clients, and monitor live team updates in real time.'
                      : 'Manage all business clients assigned to you. Log calls, WhatsApp, follow-ups, and notes — updates sync automatically.'}
                  </p>
                  <div className="mt-3 pt-3 border-t border-[#f1f1f1]">
                    <button
                      type="button"
                      onClick={() => {
                        setHelpOpen(false);
                        onExitDashboard();
                      }}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0099ff] hover:text-[#0077ff] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Return to Landing Page</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <ProfileMenu
            variant="topbar"
            onNavigate={onSelectNav}
            onExitDashboard={onExitDashboard}
          />
        </div>
      </div>
    </header>
  );
}
