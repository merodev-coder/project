import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FileSearch,
  Code2,
  MessageSquare,
  Server,
  Shield,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useData } from '@/context/DataContext';
import { getNavItemsForRole } from '@/config/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { NavItem } from '@/types';

const iconMap: Record<string, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  logs: FileSearch,
  scanner: Code2,
  alerts: MessageSquare,
  server: Server,
};

const shellClass =
  'flex h-full min-h-0 flex-col border-r border-white/[0.08] bg-[#111318]/80 backdrop-blur-xl';

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <nav className="space-y-1.5 px-3">
      {items.map((item) => {
        const Icon = iconMap[item.icon] ?? FileSearch;

        return (
          <NavLink
            key={item.id}
            to={item.path}
            end={item.path === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group block rounded-xl border border-transparent outline-none transition-colors duration-300',
                isActive ? 'border-[#00d4c3]/25 bg-[#00d4c3]/[0.08]' : 'hover:border-white/[0.06] hover:bg-white/[0.04]'
              )
            }
          >
            {({ isActive }) => (
              <motion.div
                className={cn(
                  'relative flex items-center gap-3 px-3.5 py-3 text-sm font-medium',
                  isActive ? 'text-[#00d4c3]' : 'text-zinc-500 hover:text-zinc-100'
                )}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              >
                {isActive && (
                  <span
                    className="absolute left-0 top-1/2 h-8 w-0.5 -translate-y-1/2 rounded-full bg-[#00d4c3] shadow-[0_0_14px_rgba(0,212,195,0.55)]"
                    aria-hidden
                  />
                )}
                <Icon
                  className={cn(
                    'h-5 w-5 shrink-0 transition-colors duration-300',
                    isActive ? 'text-[#00d4c3]' : 'text-zinc-500 group-hover:text-[#00d4c3]/80'
                  )}
                />
                <span className="truncate tracking-tight">{item.label}</span>
              </motion.div>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

export default function Sidebar() {
  const { user, logout } = useData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const navItems = user ? getNavItemsForRole(user.role) : [];

  const initials = user?.name
    ? user.name
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '?';

  const sidebarInner = (
    <>
      <div className="flex h-[4.75rem] items-center justify-between gap-3 border-b border-white/[0.08] px-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <motion.div
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#00d4c3] to-[#00a896] shadow-lg shadow-[#00d4c3]/25"
            whileHover={{ scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
          >
            <Shield className="h-6 w-6 text-[#050505]" strokeWidth={2} />
          </motion.div>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-tight text-[#f4f6fb]">Aegis AI</p>
            <p className="truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b7280]">
              Next-Gen SIEM Platform
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-zinc-400 backdrop-blur-md transition-colors hover:border-[#00d4c3]/25 hover:text-[#f4f6fb] lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-6">
        <p className="mb-3 px-5 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">Console</p>
        <NavLinks items={navItems} onNavigate={() => setMobileOpen(false)} />
      </div>

      <div className="border-t border-white/[0.08] p-4">
        {user && (
          <motion.div
            className="mb-3 flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 backdrop-blur-md"
            whileHover={{ scale: 1.01 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          >
            <Avatar className="h-9 w-9 border border-white/[0.1]">
              <AvatarFallback className="bg-[#00d4c3]/15 text-xs font-semibold text-[#00d4c3]">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[#f4f6fb]">{user.name}</p>
              <p className="truncate text-[11px] uppercase tracking-wider text-zinc-500">{user.role}</p>
            </div>
          </motion.div>
        )}
        <motion.button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3.5 py-3 text-sm font-medium text-zinc-500 transition-colors hover:border-[#ff3b30]/25 hover:bg-[#ff3b30]/10 hover:text-[#ff3b30]"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.99 }}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          Log out
        </motion.button>
      </div>
    </>
  );

  return (
    <>
      <motion.button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-4 z-40 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-[#111318]/80 text-[#f4f6fb] shadow-lg backdrop-blur-xl lg:hidden"
        aria-label="Open menu"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.97 }}
      >
        <Menu className="h-5 w-5" />
      </motion.button>

      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-sm lg:hidden"
          aria-label="Close menu"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          shellClass,
          'fixed inset-y-0 left-0 z-50 w-[288px] -translate-x-full transition-transform duration-300 ease-out lg:z-30 lg:translate-x-0 xl:w-[300px]',
          mobileOpen && 'translate-x-0'
        )}
      >
        <div className="flex h-full min-h-0 flex-col lg:h-screen">{sidebarInner}</div>
      </aside>
    </>
  );
}
