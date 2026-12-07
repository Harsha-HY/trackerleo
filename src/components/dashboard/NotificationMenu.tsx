import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck } from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';

export function NotificationMenu() {
  const [open, setOpen] = useState(false);
  const { notifications, markAllNotificationsRead, markNotificationRead } = useLeadsWorkspace();
  const menuRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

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

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative grid place-items-center h-9 w-9 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f7f8fa] text-[#0d0d0d] transition-colors cursor-pointer"
      >
        <Bell className="h-4 w-4 text-[#575757]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0099ff] px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            role="menu"
            className="absolute right-0 top-full mt-2 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#e3e3e3] bg-white p-2 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.2)]"
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#f1f1f1]">
              <div>
                <p className="text-[13px] font-semibold text-[#0d0d0d]">Notifications</p>
                <p className="text-[11px] text-[#575757]">Workspace updates</p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0099ff] hover:text-[#0077ff] cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Mark all read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-[13px] font-medium text-[#0d0d0d]">No notifications yet</p>
                <p className="mt-1 text-[11.5px] text-[#64748b]">
                  Alerts will appear here when business searches or follow-ups are logged.
                </p>
              </div>
            ) : (
              <div className="py-1 divide-y divide-[#f5f5f5]">
                {notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => markNotificationRead(item.id)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 transition-colors cursor-pointer ${
                      item.unread
                        ? 'bg-[#0099ff]/[0.04] hover:bg-[#0099ff]/[0.08]'
                        : 'hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12.5px] font-semibold text-[#0d0d0d]">{item.title}</p>
                      {item.unread && (
                        <span
                          className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#0099ff]"
                          aria-label="Unread"
                        />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#575757] leading-snug">
                      {item.detail}
                    </p>
                    <p className="mt-1 text-[10.5px] text-[#8a8a8a]">{item.time}</p>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
