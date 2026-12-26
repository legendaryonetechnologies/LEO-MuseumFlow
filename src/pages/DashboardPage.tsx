import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  Landmark,
  MoveRight,
  Plus,
  Ticket,
  Users,
  IndianRupee,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMuseumStore } from '../store/useMuseumStore';
import { formatDate, formatDateTime, formatInr, todayIso } from '../utils/format';
import { isConditionReviewOverdue, isLoanOverdue } from '../utils/rules';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ArtefactThumbnail } from '../components/ui/ArtefactThumbnail';
import { ROLES } from '../data/roles';

const CHART_COLORS = ['#8C5825', '#2F7D6E', '#C48A45', '#5A4A37', '#8F7756', '#3D3731'];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const branchFilter = useMuseumStore((s) => s.settings.activeBranchFilter);
  const activeRole = useMuseumStore((s) => s.settings.activeRole);
  const dateFmt = useMuseumStore((s) => s.settings.profile.dateFormat);
  const branches = useMuseumStore((s) => s.branches);
  const artefacts = useMuseumStore((s) => s.artefacts);
  const movements = useMuseumStore((s) => s.movements);
  const conditions = useMuseumStore((s) => s.conditions);
  const exhibitions = useMuseumStore((s) => s.exhibitions);
  const tickets = useMuseumStore((s) => s.tickets);
  const activities = useMuseumStore((s) => s.activities);

  const roleDef = ROLES[activeRole];

  const scopedArtefacts = useMemo(
    () =>
      artefacts.filter(
        (a) => !a.archived && (branchFilter === 'all' || a.branchId === branchFilter)
      ),
    [artefacts, branchFilter]
  );

  const scopedExhibitions = useMemo(
    () =>
      exhibitions.filter(
        (e) => !e.archived && (branchFilter === 'all' || e.branchId === branchFilter)
      ),
    [exhibitions, branchFilter]
  );

  const scopedTickets = useMemo(() => {
    const exhIds = new Set(scopedExhibitions.map((e) => e.id));
    return tickets.filter((t) => branchFilter === 'all' || exhIds.has(t.exhibitionId));
  }, [tickets, scopedExhibitions, branchFilter]);

  const metrics = useMemo(() => {
    const today = todayIso();
    const totalObjects = scopedArtefacts.length;
    const onDisplay = scopedArtefacts.filter((a) => a.status === 'On Display').length;
    const loanDeadlines = scopedExhibitions.filter(
      (e) =>
        e.recordType !== 'Exhibition' &&
        e.displayStatus !== 'Returned' &&
        e.displayStatus !== 'Closed' &&
        e.displayStatus !== 'Cancelled'
    );
    const overdueLoans = loanDeadlines.filter((e) => isLoanOverdue(e, today)).length;
    const validTickets = scopedTickets.filter((t) => t.status !== 'Voided' && t.status !== 'Reversed');
    const attendance = validTickets.reduce((sum, t) => sum + t.issuedCount, 0);
    const ticketRevenue = validTickets.reduce((sum, t) => sum + t.totalAmountInr, 0);
    const scopedArtIds = new Set(scopedArtefacts.map((a) => a.id));
    const openReviews = conditions.filter(
      (c) =>
        !c.archived &&
        scopedArtIds.has(c.artefactId) &&
        (c.exceptionFlag ||
          c.status === 'Scheduled' ||
          c.status === 'Recorded' ||
          isConditionReviewOverdue(c.nextReviewDate, c.status, today))
    ).length;

    return {
      totalObjects,
      onDisplay,
      loanCount: loanDeadlines.length,
      overdueLoans,
      attendance,
      ticketRevenue,
      openReviews,
    };
  }, [scopedArtefacts, scopedExhibitions, scopedTickets, conditions]);

  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of scopedArtefacts) {
      counts.set(a.category, (counts.get(a.category) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, value]) => ({ name: name.split(' ')[0], fullName: name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [scopedArtefacts]);

  const statusData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of scopedArtefacts) {
      counts.set(a.status, (counts.get(a.status) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [scopedArtefacts]);

  const pendingMovements = useMemo(
    () =>
      movements
        .filter((m) => !m.archived && (m.status === 'Requested' || m.status === 'Approved' || m.status === 'In Transit'))
        .slice(0, 4),
    [movements]
  );

  const exceptionConditions = useMemo(
    () =>
      conditions
        .filter((c) => !c.archived && (c.exceptionFlag || c.status === 'Exception Open' || isConditionReviewOverdue(c.nextReviewDate, c.status)))
        .slice(0, 4),
    [conditions]
  );

  const featuredGallery = useMemo(
    () => scopedArtefacts.filter((a) => a.status === 'On Display').slice(0, 4),
    [scopedArtefacts]
  );

  const activeBranchName =
    branchFilter === 'all'
      ? 'All Museum Sites'
      : branches.find((b) => b.id === branchFilter)?.name ?? 'Site';

  const kpis = [
    {
      label: 'Collection Objects',
      value: metrics.totalObjects,
      sub: `${scopedArtefacts.filter((a) => a.status === 'In Storage').length} in storage`,
      icon: Archive,
      to: '/catalogue',
      accent: 'text-ink-900 dark:text-sandstone-50',
    },
    {
      label: 'Items on Display',
      value: metrics.onDisplay,
      sub: `${metrics.totalObjects ? Math.round((metrics.onDisplay / metrics.totalObjects) * 100) : 0}% of catalogue`,
      icon: Landmark,
      to: '/catalogue?status=On+Display',
      accent: 'text-verdigris-700 dark:text-verdigris-100',
    },
    {
      label: 'Active Loan Deadlines',
      value: metrics.loanCount,
      sub: metrics.overdueLoans > 0 ? `${metrics.overdueLoans} overdue return` : 'All on schedule',
      icon: CalendarClock,
      to: '/exhibitions',
      accent: metrics.overdueLoans > 0 ? 'text-red-700 dark:text-red-300' : 'text-bronze-700 dark:text-bronze-300',
    },
    {
      label: 'Exhibition Attendance',
      value: metrics.attendance,
      sub: 'Issued valid admissions',
      icon: Users,
      to: '/tickets',
      accent: 'text-ink-900 dark:text-sandstone-50',
    },
    {
      label: 'Ticket Revenue (Demo)',
      value: formatInr(metrics.ticketRevenue),
      sub: 'Excludes voided/reversed',
      icon: IndianRupee,
      to: '/reports',
      accent: 'text-bronze-700 dark:text-bronze-300',
    },
    {
      label: 'Condition Reviews',
      value: metrics.openReviews,
      sub: 'Pending / open exceptions',
      icon: ClipboardCheck,
      to: '/conditions',
      accent: metrics.openReviews > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-verdigris-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top editorial welcome bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-sandstone-200 dark:border-ink-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-bronze-700 dark:text-bronze-300">
            {activeBranchName} · {roleDef.label} View
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink-900 dark:text-sandstone-50 tracking-tight mt-0.5">
            Museum Operations Console
          </h1>
          <p className="text-sm text-ink-600 dark:text-sandstone-400 mt-1 max-w-2xl">
            Live synthetic records for accessioning, gallery rotation, condition observations, loan tracking, and capacity-aware ticketing.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {roleDef.permissions.catalogue.create && (
            <button type="button" onClick={() => navigate('/catalogue?new=1')} className="btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" />
              Accession Object
            </button>
          )}
          {roleDef.permissions.movements.create && (
            <button type="button" onClick={() => navigate('/movements?new=1')} className="btn-secondary text-xs">
              <MoveRight className="w-3.5 h-3.5" />
              Log Movement
            </button>
          )}
          {roleDef.permissions.tickets.create && (
            <button type="button" onClick={() => navigate('/tickets')} className="btn-bronze text-xs">
              <Ticket className="w-3.5 h-3.5" />
              Ticket Desk
            </button>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="museum-card-hover p-4 flex flex-col justify-between group"
            >
              <div className="flex items-center justify-between text-ink-400 dark:text-sandstone-400 mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider leading-tight">
                  {kpi.label}
                </span>
                <Icon className="w-4 h-4 shrink-0 text-bronze-600 dark:text-bronze-400 group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div>
                <div className={`text-2xl font-display font-bold tracking-tight ${kpi.accent}`}>
                  {kpi.value}
                </div>
                <p className="text-[11px] text-ink-500 dark:text-sandstone-400 mt-0.5 truncate">
                  {kpi.sub}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Main operational split: Working Queue + Visual Floor Highlight */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Registrar & Curator Working Queue */}
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Active Movements Queue */}
          <div className="museum-card overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-sandstone-200 dark:border-ink-800 flex items-center justify-between bg-sandstone-50/70 dark:bg-ink-950/50">
              <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-sandstone-50">
                Movement Queue
              </h2>
              <Link to="/movements" className="text-xs font-medium text-bronze-700 dark:text-bronze-300 hover:underline inline-flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y divide-sandstone-100 dark:divide-ink-800 flex-1">
              {pendingMovements.length === 0 ? (
                <p className="p-5 text-xs text-ink-500 text-center">No pending movements in queue.</p>
              ) : (
                pendingMovements.map((m) => {
                  const art = artefacts.find((a) => a.id === m.artefactId);
                  return (
                    <Link
                      key={m.id}
                      to={`/movements/${m.id}`}
                      className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-sandstone-50 dark:hover:bg-ink-800/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-bronze-700 dark:text-bronze-300">
                            {m.refCode}
                          </span>
                          <StatusBadge status={m.status} />
                        </div>
                        <p className="text-sm font-medium text-ink-900 dark:text-sandstone-100 truncate mt-1">
                          {art?.title ?? 'Unknown object'}
                        </p>
                        <p className="text-xs text-ink-500 dark:text-sandstone-400 truncate">
                          → {m.storageRoom} · {formatDate(m.movementDate, dateFmt)}
                        </p>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          {/* Condition Exceptions & Overdue */}
          <div className="museum-card overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-sandstone-200 dark:border-ink-800 flex items-center justify-between bg-sandstone-50/70 dark:bg-ink-950/50">
              <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-sandstone-50 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Review Exceptions
              </h2>
              <Link to="/conditions" className="text-xs font-medium text-bronze-700 dark:text-bronze-300 hover:underline inline-flex items-center gap-1">
                Review <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y divide-sandstone-100 dark:divide-ink-800 flex-1">
              {exceptionConditions.length === 0 ? (
                <p className="p-5 text-xs text-ink-500 text-center">No open condition exceptions.</p>
              ) : (
                exceptionConditions.map((c) => {
                  const art = artefacts.find((a) => a.id === c.artefactId);
                  const overdue = isConditionReviewOverdue(c.nextReviewDate, c.status);
                  return (
                    <Link
                      key={c.id}
                      to={`/conditions/${c.id}`}
                      className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-sandstone-50 dark:hover:bg-ink-800/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-ink-600 dark:text-sandstone-300">
                            {c.refCode}
                          </span>
                          <StatusBadge status={c.conditionCategory} />
                          {overdue && <StatusBadge status="Overdue" />}
                        </div>
                        <p className="text-sm font-medium text-ink-900 dark:text-sandstone-100 truncate mt-1">
                          {art?.title ?? 'Unknown object'}
                        </p>
                        <p className="text-xs text-ink-500 dark:text-sandstone-400 truncate">
                          Next review: {formatDate(c.nextReviewDate, dateFmt)}
                        </p>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          {/* Collection by Category Chart */}
          <div className="museum-card p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-sandstone-50">
                Collection by Category
              </h2>
              <span className="text-[11px] text-ink-500">Top 6</span>
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9E1D3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B6358' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B6358' }} />
                  <Tooltip
                    formatter={(val: number) => [`${val} object(s)`, 'Count']}
                    contentStyle={{ borderRadius: 10, border: '1px solid #DACCB6', fontSize: 12 }}
                  />
                  <Bar
                    dataKey="value"
                    radius={[6, 6, 0, 0]}
                    onClick={(entry) => navigate(`/catalogue?category=${encodeURIComponent(entry.fullName)}`)}
                    className="cursor-pointer"
                  >
                    {categoryData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Status Distribution Donut */}
          <div className="museum-card p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-sandstone-50">
                Status Breakdown
              </h2>
              <span className="text-[11px] text-ink-500">Click slice to filter</span>
            </div>
            <div className="h-52 flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={44}
                    outerRadius={74}
                    paddingAngle={2}
                    onClick={(entry) => navigate(`/catalogue?status=${encodeURIComponent(entry.name)}`)}
                    className="cursor-pointer"
                  >
                    {statusData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #DACCB6', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="w-36 shrink-0 space-y-1.5 text-xs">
                {statusData.slice(0, 6).map((s, i) => (
                  <div key={s.name} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 truncate text-ink-600 dark:text-sandstone-300">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="truncate">{s.name}</span>
                    </span>
                    <span className="font-semibold text-ink-900 dark:text-sandstone-100">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Featured On Display & Recent Activity */}
        <div className="space-y-5">
          <div className="museum-card overflow-hidden">
            <div className="px-4 py-3 border-b border-sandstone-200 dark:border-ink-800 flex items-center justify-between bg-sandstone-50/70 dark:bg-ink-950/50">
              <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-sandstone-50">
                Currently On Display
              </h2>
              <Link to="/catalogue?view=gallery" className="text-xs font-medium text-bronze-700 dark:text-bronze-300 hover:underline">
                Gallery
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5 p-3">
              {featuredGallery.map((a) => (
                <Link
                  key={a.id}
                  to={`/catalogue/${a.id}`}
                  className="group rounded-lg border border-sandstone-200 dark:border-ink-800 overflow-hidden hover:border-bronze-400 transition-colors"
                >
                  <ArtefactThumbnail
                    artworkKey={a.artworkKey}
                    imageDataUrl={a.imageDataUrl}
                    title={a.title}
                    className="w-full h-24 object-cover border-0"
                  />
                  <div className="p-2 bg-white dark:bg-ink-900">
                    <p className="text-[10px] font-mono text-bronze-700 dark:text-bronze-300">
                      {a.accessionId}
                    </p>
                    <p className="text-xs font-medium text-ink-900 dark:text-sandstone-100 truncate">
                      {a.title}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="museum-card overflow-hidden">
            <div className="px-4 py-3 border-b border-sandstone-200 dark:border-ink-800 bg-sandstone-50/70 dark:bg-ink-950/50">
              <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-sandstone-50">
                Recent Activity
              </h2>
            </div>
            <div className="divide-y divide-sandstone-100 dark:divide-ink-800 max-h-72 overflow-y-auto">
              {activities.slice(0, 7).map((act) => (
                <div key={act.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-bronze-700 dark:text-bronze-300">
                      {act.action} · {act.entityRef}
                    </span>
                    <span className="text-ink-400">{formatDateTime(act.timestamp).split(',')[0]}</span>
                  </div>
                  <p className="text-xs text-ink-700 dark:text-sandstone-200 mt-0.5">{act.summary}</p>
                  <p className="text-[10px] text-ink-400 mt-0.5">{act.actorAlias}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
