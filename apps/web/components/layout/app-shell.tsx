'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Award,
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  Compass,
  Flag,
  FolderKanban,
  History,
  LayoutDashboard,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  Package,
  Recycle,
  Settings,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { NotificationDTO, UserRole } from '@ecotrack/shared';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/services/api-client';
import { cn, formatLocalDateTime } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const userNav: NavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/tracker', label: 'Plastic Tracker', icon: Package },
  { href: '/dashboard/alternatives', label: 'Alternatives', icon: Sparkles },
  { href: '/dashboard/segregation', label: 'Segregation Guide', icon: Recycle },
  { href: '/dashboard/report-waste', label: 'Report Litter', icon: MapPin },
  { href: '/dashboard/challenges', label: 'Challenges', icon: Award },
  { href: '/dashboard/profile', label: 'Profile & Settings', icon: Settings },
];

const adminNav: NavItem[] = [
  { href: '/admin/dashboard', label: 'Admin Overview', icon: LayoutDashboard },
  { href: '/admin/analytics', label: 'Impact Analytics', icon: BarChart3 },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/institutions', label: 'Institutions', icon: Building2 },
  { href: '/admin/departments', label: 'Departments', icon: FolderKanban },
  { href: '/admin/products', label: 'Plastic Catalogue', icon: Package },
  { href: '/admin/alternatives', label: 'Alternatives', icon: Sparkles },
  { href: '/admin/reports', label: 'Waste Reports', icon: Flag },
  { href: '/admin/challenges', label: 'Challenges', icon: Award },
  { href: '/admin/campaigns', label: 'Campaigns', icon: Compass },
  { href: '/admin/collections', label: 'Collections', icon: Truck },
  { href: '/admin/settings', label: 'Settings & Audit', icon: ShieldCheck },
];

const partnerNav: NavItem[] = [
  { href: '/partner/dashboard', label: 'Partner Overview', icon: LayoutDashboard },
  { href: '/partner/assignments', label: 'Assignments', icon: ClipboardCheck },
  { href: '/partner/collections', label: 'Active Collections', icon: Truck },
  { href: '/partner/history', label: 'Disposal History', icon: History },
];

export function AppShell({
  portal,
  children,
}: {
  portal: 'user' | 'admin' | 'partner';
  children: React.ReactNode;
}) {
  const { user, loading, sessionExpired, loggingOut, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ items: NotificationDTO[]; unreadCount: number }>(
        '/notifications',
      );
      setNotifications(res.items);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore transient notification errors
    }
  }, [user]);

  useEffect(() => {
    if (!loading && !user) {
      const target = loggingOut
        ? '/login'
        : sessionExpired
          ? '/login?expired=1'
          : `/login?next=${encodeURIComponent(pathname)}`;
      router.replace(target);
      return;
    }
    if (!loading && user) {
      if (portal === 'admin' && user.role !== UserRole.INSTITUTION_ADMIN && user.role !== UserRole.SUPER_ADMIN) {
        router.replace('/dashboard');
        return;
      }
      if (portal === 'partner' && user.role !== UserRole.WASTE_PARTNER && user.role !== UserRole.SUPER_ADMIN) {
        router.replace('/dashboard');
        return;
      }
      if (!user.onboardingCompleted && portal === 'user' && pathname !== '/onboarding') {
        router.replace('/onboarding');
        return;
      }
      loadNotifications();
    }
  }, [loading, user, sessionExpired, loggingOut, portal, pathname, router, loadNotifications]);

  const markRead = async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    loadNotifications();
  };

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'POST' });
    loadNotifications();
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-canvas">
        <div className="flex items-center gap-3 text-sm font-medium text-ink-secondary">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          Loading EcoTrack workspace...
        </div>
      </div>
    );
  }

  const navItems = portal === 'admin' ? adminNav : portal === 'partner' ? partnerNav : userNav;

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3 py-5">
      <div>
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Leaf className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-bold text-ink">EcoTrack</p>
            <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-700">
              {portal === 'admin' ? 'Institution Admin' : portal === 'partner' ? 'Waste Partner' : 'Personal'}
            </p>
          </div>
        </Link>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink',
                )}
              >
                <Icon className={cn('h-4 w-4', active ? 'text-emerald-700' : 'text-ink-muted')} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {(user.role === UserRole.INSTITUTION_ADMIN || user.role === UserRole.SUPER_ADMIN) && (
          <div className="mt-6 border-t border-surface-border pt-4">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Switch Portal
            </p>
            <Link
              href={portal === 'admin' ? '/dashboard' : '/admin/dashboard'}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
            >
              {portal === 'admin' ? 'Personal Tracker View' : 'Institution Admin View'}
            </Link>
            {user.role === UserRole.SUPER_ADMIN && portal !== 'partner' && (
              <Link
                href="/partner/dashboard"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted"
              >
                Waste Partner View
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-surface-border pt-4">
        <div className="mb-3 px-3">
          <p className="truncate text-sm font-semibold text-ink">
            {user.firstName} {user.lastName}
          </p>
          <p className="truncate text-xs text-ink-muted">{user.institutionName ?? user.email}</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.replace('/login');
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface-canvas">
      <aside className="hidden w-64 shrink-0 border-r border-surface-border bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{SidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-ink/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 border-r border-surface-border bg-white">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1 text-ink-muted"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-surface-border bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-ink-secondary hover:bg-surface-muted lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <span className="text-xs font-medium text-ink-muted">
                {user.institutionName ?? 'EcoTrack Sustainability Platform'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 sm:inline-flex">
              {user.sustainabilityPoints} pts
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  if (!notifOpen) loadNotifications();
                }}
                className="relative rounded-lg border border-surface-border bg-white p-2 text-ink-secondary hover:bg-surface-muted"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-surface-border bg-white p-3 shadow-elevated sm:w-96">
                  <div className="mb-2 flex items-center justify-between border-b border-surface-border pb-2">
                    <span className="text-sm font-semibold text-ink">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-medium text-emerald-700 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-ink-muted">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => !n.isRead && markRead(n.id)}
                          className={cn(
                            'w-full rounded-lg p-2.5 text-left transition-colors',
                            n.isRead ? 'bg-white hover:bg-surface-muted' : 'bg-emerald-50/70 hover:bg-emerald-50',
                          )}
                        >
                          <p className="text-xs font-semibold text-ink">{n.title}</p>
                          <p className="mt-0.5 text-xs text-ink-secondary">{n.message}</p>
                          <p className="mt-1 text-[10px] text-ink-muted">
                            {formatLocalDateTime(n.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
