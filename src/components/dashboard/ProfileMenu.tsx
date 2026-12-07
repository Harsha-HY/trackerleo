import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ChevronDown, Settings, User } from 'lucide-react';
import { usePlatformSettings } from '../../context/SettingsContext';
import { WORKSPACE_ACCOUNT } from '../../data/dashboardData';
import { DashboardNavId } from '../../types/dashboard';

interface ProfileMenuProps {
  onNavigate: (nav: DashboardNavId) => void;
  onExitDashboard: () => void;
  variant?: 'topbar' | 'sidebar';
  collapsed?: boolean;
}

export function ProfileMenu({
  onNavigate,
  onExitDashboard,
  variant = 'topbar',
  collapsed = false,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { settings } = usePlatformSettings();

  const displayName = settings.profile.fullName.trim() || WORKSPACE_ACCOUNT.name;
  const displayRole = settings.profile.jobTitle.trim() || WORKSPACE_ACCOUNT.role;
  const displayEmail = settings.profile.email.trim() || WORKSPACE_ACCOUNT.email;
  const displayInitials = settings.profile.fullName.trim()
    ? settings.profile.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('')
    : WORKSPACE_ACCOUNT.initials;

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onEscape);
    };
  }, []);

  const isSidebar = variant === 'sidebar';

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open account menu"
        className={
          isSidebar
            ? `w-full flex items-center ${
                collapsed ? 'justify-center p-1.5' : 'justify-between gap-2.5 p-2'
              } rounded-2xl border border-[#e3e3e3] bg-[#f8fafc] hover:bg-[#f1f5f9] transition-colors cursor-pointer`
            : 'flex items-center gap-2 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f7f8fa] p-1 sm:pl-1.5 sm:pr-3 sm:py-1 transition-colors cursor-pointer'
        }
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {settings.profile.photoDataUrl ? (
            <img
              src={settings.profile.photoDataUrl}
              alt="Profile"
              className="h-8 w-8 shrink-0 rounded-full object-cover border border-[#e3e3e3]"
            />
          ) : (
            <span className="grid place-items-center h-8 w-8 shrink-0 rounded-full bg-[#0d0d0d] text-white text-[12px] font-semibold">
              {displayInitials}
            </span>
          )}
          {(!isSidebar || !collapsed) && (
            <div className={`${isSidebar ? 'block' : 'hidden sm:block'} text-left min-w-0`}>
              <p className="text-[13px] font-semibold text-[#0d0d0d] truncate leading-tight">
                {displayName}
              </p>
              {isSidebar && (
                <p className="text-[11px] text-[#575757] truncate leading-tight mt-0.5">
                  {displayRole}
                </p>
              )}
            </div>
          )}
        </div>
        {(!isSidebar || !collapsed) && (
          <ChevronDown
            className={`${isSidebar ? 'block' : 'hidden sm:block'} h-3.5 w-3.5 text-[#575757] shrink-0 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: isSidebar ? 6 : -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: isSidebar ? 6 : -6, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            role="menu"
            className={`absolute z-50 w-64 rounded-2xl border border-[#e3e3e3] bg-white p-2 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.2)] ${
              isSidebar
                ? collapsed
                  ? 'left-full bottom-0 ml-2'
                  : 'left-0 bottom-full mb-2'
                : 'right-0 top-full mt-2'
            }`}
          >
            <div className="px-3 py-2.5 border-b border-[#f1f1f1]">
              <p className="text-[13px] font-semibold text-[#0d0d0d]">{displayName}</p>
              <p className="text-[11.5px] text-[#575757] mt-0.5">{displayRole}</p>
              <p className="text-[11px] text-[#8a8a8a] mt-0.5">{displayEmail}</p>
            </div>

            <div className="py-1 space-y-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onNavigate('settings');
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f1f5f9] transition-colors cursor-pointer"
              >
                <User className="h-4 w-4 text-[#575757]" aria-hidden="true" />
                <span>Workspace Profile</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onNavigate('settings');
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f1f5f9] transition-colors cursor-pointer"
              >
                <Settings className="h-4 w-4 text-[#575757]" aria-hidden="true" />
                <span>Workspace Settings</span>
              </button>
            </div>

            <div className="pt-1 border-t border-[#f1f1f1]">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onExitDashboard();
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#0077ff] hover:bg-[#0099ff]/8 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Landing Page</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
