import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Archive,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Landmark,
  LayoutDashboard,
  Menu,
  Moon,
  MoveRight,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Ticket,
  X,
} from 'lucide-react';
import { useMuseumStore } from '../../store/useMuseumStore';
import { ROLE_LIST, ROLES } from '../../data/roles';
import { ToastContainer } from '../ui/ToastContainer';
import { Modal } from '../ui/Modal';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  moduleKey?: 'catalogue' | 'movements' | 'conditions' | 'exhibitions' | 'tickets' | 'programs' | 'reports' | 'settings';
}

const NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    heading: 'Collections',
    items: [
      { to: '/catalogue', label: 'Collection Catalogue', icon: Archive, moduleKey: 'catalogue' },
      { to: '/movements', label: 'Storage & Movements', icon: MoveRight, moduleKey: 'movements' },
      { to: '/conditions', label: 'Condition & Reviews', icon: ClipboardCheck, moduleKey: 'conditions' },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { to: '/exhibitions', label: 'Exhibitions & Loans', icon: Landmark, moduleKey: 'exhibitions' },
      { to: '/tickets', label: 'Tickets & Visits', icon: Ticket, moduleKey: 'tickets' },
      { to: '/programs', label: 'Programs & Calendar', icon: CalendarDays, moduleKey: 'programs' },
    ],
  },
  {
    heading: 'Insights & Admin',
    items: [
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, moduleKey: 'reports' },
      { to: '/settings', label: 'Settings', icon: Settings, moduleKey: 'settings' },
    ],
  },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const settings = useMuseumStore((s) => s.settings);
  const branches = useMuseumStore((s) => s.branches);
  const notifications = useMuseumStore((s) => s.notifications);
  const artefacts = useMuseumStore((s) => s.artefacts);
  const movements = useMuseumStore((s) => s.movements);
  const conditions = useMuseumStore((s) => s.conditions);
  const exhibitions = useMuseumStore((s) => s.exhibitions);
  const tickets = useMuseumStore((s) => s.tickets);
  const programs = useMuseumStore((s) => s.programs);

  const toggleTheme = useMuseumStore((s) => s.toggleTheme);
  const setSidebarCollapsed = useMuseumStore((s) => s.setSidebarCollapsed);
  const setRole = useMuseumStore((s) => s.setRole);
  const setBranchFilter = useMuseumStore((s) => s.setBranchFilter);
  const markNotificationRead = useMuseumStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useMuseumStore((s) => s.markAllNotificationsRead);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [logoError, setLogoError] = useState(false);

  const roleDef = ROLES[settings.activeRole];
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const canRead = (key?: NavItem['moduleKey']) => {
    if (!key) return true;
    return roleDef.permissions[key].read;
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { id: string; group: string; title: string; subtitle: string; route: string }[] = [];

    for (const a of artefacts) {
      if (
        a.title.toLowerCase().includes(q) ||
        a.accessionId.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.refCode.toLowerCase().includes(q)
      ) {
        results.push({ id: a.id, group: 'Artefact', title: a.title, subtitle: `${a.accessionId} · ${a.status}`, route: `/catalogue/${a.id}` });
      }
    }
    for (const ex of exhibitions) {
      if (ex.title.toLowerCase().includes(q) || ex.refCode.toLowerCase().includes(q) || ex.venue.toLowerCase().includes(q)) {
        results.push({ id: ex.id, group: ex.recordType, title: ex.title, subtitle: `${ex.refCode} · ${ex.displayStatus}`, route: `/exhibitions/${ex.id}` });
      }
    }
    for (const m of movements) {
      if (m.refCode.toLowerCase().includes(q) || m.reason.toLowerCase().includes(q) || m.storageRoom.toLowerCase().includes(q)) {
        results.push({ id: m.id, group: 'Movement', title: `${m.refCode} · ${m.storageRoom}`, subtitle: m.reason, route: `/movements/${m.id}` });
      }
    }
    for (const c of conditions) {
      if (c.refCode.toLowerCase().includes(q) || c.observationNote.toLowerCase().includes(q)) {
        results.push({ id: c.id, group: 'Condition', title: `${c.refCode} · ${c.conditionCategory}`, subtitle: c.observationNote.slice(0, 60), route: `/conditions/${c.id}` });
      }
    }
    for (const t of tickets) {
      if (t.receiptNo.toLowerCase().includes(q) || t.visitorAlias.toLowerCase().includes(q) || t.refCode.toLowerCase().includes(q)) {
        results.push({ id: t.id, group: 'Ticket', title: `${t.receiptNo} · ${t.visitorAlias}`, subtitle: `${t.ticketType} · ${t.status}`, route: `/tickets/${t.id}` });
      }
    }
    for (const p of programs) {
      if (p.title.toLowerCase().includes(q) || p.refCode.toLowerCase().includes(q)) {
        results.push({ id: p.id, group: 'Program', title: p.title, subtitle: `${p.date} · ${p.status}`, route: `/programs/${p.id}` });
      }
    }
    return results.slice(0, 14);
  }, [searchQuery, artefacts, exhibitions, movements, conditions, tickets, programs]);

  const breadcrumb = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    if (parts.length === 0) return 'Dashboard';
    const map: Record<string, string> = {
      catalogue: 'Collection Catalogue',
      movements: 'Storage & Movements',
      conditions: 'Condition & Reviews',
      exhibitions: 'Exhibitions & Loans',
      tickets: 'Tickets & Visits',
      programs: 'Programs & Calendar',
      reports: 'Reports & Analytics',
      settings: 'Settings',
    };
    return parts.map((p, idx) => (idx === 0 ? map[p] || p : 'Detail View')).join(' / ');
  }, [location.pathname]);

  const collapsed = settings.sidebarCollapsed;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-ink-950 text-sandstone-100 select-none">
      {/* Brand */}
      <div className={`h-16 px-4 flex items-center justify-between border-b border-ink-800/90 ${collapsed ? 'justify-center px-2' : ''}`}>
        <NavLink to="/" className="flex items-center gap-2.5 min-w-0">
          {!logoError ? (
            <img
              src="/leo-logo.png"
              alt="Legendary One"
              onError={() => setLogoError(true)}
              className="w-8 h-8 rounded-md object-contain bg-sandstone-50 p-0.5 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-md bg-bronze-600 flex items-center justify-center font-display font-bold text-white shrink-0">
              L
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <div className="font-display text-lg font-semibold tracking-wide text-sandstone-50 truncate">
                LEO MuseumFlow
              </div>
              <div className="text-[10px] uppercase tracking-[0.16em] text-bronze-300 truncate">
                Demo Operations
              </div>
            </div>
          )}
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-sandstone-400 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((it) => canRead(it.moduleKey));
          if (items.length === 0) return null;
          return (
            <div key={group.heading}>
              {!collapsed && (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">
                  {group.heading}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-bronze-600/25 text-bronze-200 border border-bronze-500/35'
                            : 'text-sandstone-300 hover:bg-ink-800/80 hover:text-sandstone-50 border border-transparent'
                        } ${collapsed ? 'justify-center' : ''}`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-ink-800/90 space-y-2">
        {!collapsed && (
          <div className="px-2.5 py-2 rounded-lg bg-ink-900 border border-ink-800 text-[11px] text-sandstone-400 leading-snug">
            <span className="font-semibold text-bronze-300">Powered by Legendary One</span>
            <br />
            Frontend-only demo · Local storage
          </div>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!collapsed)}
          className="hidden lg:flex w-full items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs text-sandstone-400 hover:bg-ink-800 hover:text-sandstone-100 transition-colors"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <><ChevronLeft className="w-4 h-4" /><span>Collapse</span></>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-sandstone-50 dark:bg-ink-950 text-ink-900 dark:text-sandstone-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 no-print ${
          collapsed ? 'w-[70px]' : 'w-[252px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-ink-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-[264px] max-w-[82vw] h-full z-10 shadow-elevated">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white/95 dark:bg-ink-900/95 backdrop-blur border-b border-sandstone-200 dark:border-ink-800 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-ink-600 dark:text-sandstone-300 hover:bg-sandstone-100 dark:hover:bg-ink-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs font-medium text-ink-500 dark:text-sandstone-400 truncate">
                {breadcrumb}
              </div>
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-bronze-700 dark:text-bronze-300">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-bronze-500" />
                <span className="truncate">{settings.profile.organizationName}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-sandstone-300 dark:border-ink-700 bg-sandstone-50 dark:bg-ink-950 text-ink-500 dark:text-sandstone-400 hover:border-bronze-400 text-xs transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Search collection…</span>
              <kbd className="hidden md:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-sandstone-200/80 dark:bg-ink-800 text-ink-600 dark:text-sandstone-300">
                Ctrl K
              </kbd>
            </button>

            {/* Branch Filter */}
            <div className="hidden xl:flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-ink-400" />
              <select
                value={settings.activeBranchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="text-xs rounded-lg border border-sandstone-300 dark:border-ink-700 bg-white dark:bg-ink-950 px-2 py-1.5 text-ink-700 dark:text-sandstone-200 focus:outline-none focus:ring-2 focus:ring-bronze-500/40"
                aria-label="Filter by museum site"
              >
                <option value="all">All Sites</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-ink-600 dark:text-sandstone-300 hover:bg-sandstone-100 dark:hover:bg-ink-800 transition-colors"
              title="Toggle light/dark appearance"
              aria-label="Toggle theme"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-lg text-ink-600 dark:text-sandstone-300 hover:bg-sandstone-100 dark:hover:bg-ink-800 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-600" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] museum-card shadow-elevated overflow-hidden z-40">
                  <div className="px-3.5 py-2.5 border-b border-sandstone-200 dark:border-ink-800 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-ink-700 dark:text-sandstone-200">
                      Alerts &amp; Queue ({unreadCount})
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] text-bronze-600 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-sandstone-100 dark:divide-ink-800">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          navigate(n.route);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 hover:bg-sandstone-50 dark:hover:bg-ink-800/60 transition-colors ${
                          !n.read ? 'bg-bronze-50/40 dark:bg-bronze-900/15' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              n.severity === 'urgent'
                                ? 'bg-red-600'
                                : n.severity === 'warning'
                                ? 'bg-amber-500'
                                : 'bg-bronze-500'
                            }`}
                          />
                          <span className="text-xs font-semibold text-ink-900 dark:text-sandstone-50 truncate">
                            {n.title}
                          </span>
                        </div>
                        <p className="text-xs text-ink-600 dark:text-sandstone-400 mt-1 line-clamp-2">
                          {n.message}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Role / Profile Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-lg border border-sandstone-200 dark:border-ink-700 hover:bg-sandstone-50 dark:hover:bg-ink-800 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-ink-900 dark:bg-bronze-500 text-sandstone-50 dark:text-ink-950 flex items-center justify-center text-xs font-bold">
                  {roleDef.shortLabel.slice(0, 1)}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-xs font-semibold text-ink-900 dark:text-sandstone-100">
                    {roleDef.shortLabel}
                  </div>
                  <div className="text-[10px] text-ink-500 dark:text-sandstone-400">Demo Role</div>
                </div>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-72 museum-card shadow-elevated overflow-hidden z-40">
                  <div className="px-3.5 py-2.5 border-b border-sandstone-200 dark:border-ink-800 bg-sandstone-50/80 dark:bg-ink-950/60">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-bronze-700 dark:text-bronze-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Simulated Role Switcher
                    </div>
                    <p className="text-[11px] text-ink-500 dark:text-sandstone-400 mt-0.5">
                      Frontend-only demo permissions (not production auth).
                    </p>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    {ROLE_LIST.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setRole(r.id);
                          setProfileOpen(false);
                          navigate('/');
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
                          r.id === settings.activeRole
                            ? 'bg-bronze-100/80 dark:bg-bronze-900/35 text-bronze-900 dark:text-bronze-100 font-semibold'
                            : 'hover:bg-sandstone-100 dark:hover:bg-ink-800 text-ink-700 dark:text-sandstone-200'
                        }`}
                      >
                        <div>{r.label}</div>
                        <div className="text-[10px] text-ink-500 dark:text-sandstone-400 font-normal">
                          {r.actorAlias}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search LEO MuseumFlow"
        subtitle="Find artefacts, accession IDs, movements, condition logs, exhibitions, tickets, or programs"
        size="md"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              autoFocus
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type e.g. Bronze, ACC-2024-001, EXH-1005, Coimbatore…"
              className="museum-input pl-9"
            />
          </div>
          {searchQuery.trim() === '' ? (
            <p className="text-xs text-ink-500 dark:text-sandstone-400 py-4 text-center">
              Start typing to search across all locally stored museum records.
            </p>
          ) : searchResults.length === 0 ? (
            <p className="text-xs text-ink-500 dark:text-sandstone-400 py-4 text-center">
              No records match “{searchQuery}”.
            </p>
          ) : (
            <div className="divide-y divide-sandstone-100 dark:divide-ink-800 max-h-72 overflow-y-auto">
              {searchResults.map((res) => (
                <button
                  key={`${res.group}-${res.id}`}
                  type="button"
                  onClick={() => {
                    navigate(res.route);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="w-full text-left py-2.5 px-2 hover:bg-sandstone-50 dark:hover:bg-ink-800 rounded-lg flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ink-900 dark:text-sandstone-100 truncate">
                      {res.title}
                    </div>
                    <div className="text-xs text-ink-500 dark:text-sandstone-400 truncate">
                      {res.subtitle}
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-sandstone-100 dark:bg-ink-800 text-bronze-700 dark:text-bronze-300 shrink-0">
                    {res.group}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <ToastContainer />
    </div>
  );
};
