import React, { useEffect, useMemo, useState } from 'react';
import {
  isAdminOrSuperadmin,
  Query,
  UserAccount,
} from '../../types';
import { AUTHORIZED_USERS } from '../../data/users';
import {
  calculateAllManagersKpi,
  KpiTimeWindow,
} from '../../lib/kpi';
import { redirectToMainApp } from '../../lib/sso';
import wmdLogo from '../../assets/wmd-logo.jpg';
import './KPIPage.css';

const CARDS_PER_PAGE = 8;

interface KPIPageProps {
  currentUser: UserAccount;
  queries: Query[];
  users?: UserAccount[];
  onNavigate?: (page: 'home' | 'queries' | 'kpi') => void;
  onRefreshQueries?: () => Promise<Query[] | void>;
}

export const KPIPage: React.FC<KPIPageProps> = ({
  currentUser,
  queries,
  users,
  onRefreshQueries,
}) => {
  const userList = users && users.length > 0 ? users : AUTHORIZED_USERS;
  // Include everyone for KPI except Admins & Superadmins
  const kpiUsers = useMemo(
    () => userList.filter((u) => !isAdminOrSuperadmin(u)),
    [userList]
  );

  // Default to 'all' so lifetime and historical queries from Supabase are fully displayed
  const [timeWindow, setTimeWindow] = useState<KpiTimeWindow>('all');
  const [selectedManagerId, setSelectedManagerId] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Automatically refresh all historical queries straight from Supabase on mount
  useEffect(() => {
    if (onRefreshQueries) {
      onRefreshQueries().catch(() => {});
    }
  }, [onRefreshQueries]);

  // Keep live SLA/overdue calculations up to date on KPI screen
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const handleManualRefresh = async () => {
    if (!onRefreshQueries || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefreshQueries();
      setNowMs(Date.now());
    } finally {
      setIsRefreshing(false);
    }
  };

  // Compute KPI stats for all KPI-eligible users (everyone except Admins & Superadmins)
  const { stats: managerStats } = useMemo(() => {
    return calculateAllManagersKpi(queries, kpiUsers, {
      window: timeWindow,
      nowMs,
    });
  }, [queries, kpiUsers, timeWindow, nowMs]);

  const totalPages = Math.max(1, Math.ceil(managerStats.length / CARDS_PER_PAGE));

  // Clamp currentPage when totalPages changes
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // Keyboard arrow navigation for convenience (PC & TV dashboards)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'ArrowRight') {
        setCurrentPage((prev) => Math.min(totalPages, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrentPage((prev) => Math.max(1, prev - 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [totalPages]);

  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * CARDS_PER_PAGE;
  const visibleStats = managerStats.slice(startIndex, startIndex + CARDS_PER_PAGE);

  const handlePrevPage = () => {
    setCurrentPage((prev) => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(totalPages, prev + 1));
  };

  return (
    <div className="kpi-screen-container">
      {/* 1. Sleek Bubbly Header */}
      <header className="kpi-compact-header">
        <div className="kpi-header-left">
          <div className="kpi-title-cluster">
            <h1 className="kpi-page-heading">Team KPI</h1>
          </div>

          {totalPages > 1 && (
            <nav className="kpi-pagination-bar" aria-label="KPI pages">
              <button
                type="button"
                className="kpi-page-arrow-btn"
                onClick={handlePrevPage}
                disabled={safePage <= 1}
                aria-label="Previous KPI page"
                title="Previous page (Left Arrow)"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <span className="kpi-page-indicator" aria-live="polite">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                className="kpi-page-arrow-btn"
                onClick={handleNextPage}
                disabled={safePage >= totalPages}
                aria-label="Next KPI page"
                title="Next page (Right Arrow)"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </nav>
          )}
        </div>

        <div className="kpi-header-right">
          {/* Sync / Refresh Button */}
          {onRefreshQueries && (
            <button
              type="button"
              className={`kpi-refresh-btn ${isRefreshing ? 'kpi-refresh-btn--spinning' : ''}`}
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              title="Click to fetch the latest query data directly from Supabase"
            >
              <span className="kpi-refresh-icon">🔄</span>
              <span>{isRefreshing ? 'Syncing...' : 'Sync Supabase'}</span>
            </button>
          )}

          {/* Time Window Pills */}
          <div className="kpi-pill-group">
            <button
              type="button"
              className={`kpi-pill-btn ${timeWindow === 'all' ? 'kpi-pill-btn--active' : ''}`}
              onClick={() => {
                setTimeWindow('all');
                setCurrentPage(1);
              }}
            >
              All Time
            </button>
            <button
              type="button"
              className={`kpi-pill-btn ${timeWindow === '7d' ? 'kpi-pill-btn--active' : ''}`}
              onClick={() => {
                setTimeWindow('7d');
                setCurrentPage(1);
              }}
            >
              7 Days
            </button>
            <button
              type="button"
              className={`kpi-pill-btn ${timeWindow === '14d' ? 'kpi-pill-btn--active' : ''}`}
              onClick={() => {
                setTimeWindow('14d');
                setCurrentPage(1);
              }}
            >
              14 Days
            </button>
            <button
              type="button"
              className={`kpi-pill-btn ${timeWindow === '30d' ? 'kpi-pill-btn--active' : ''}`}
              onClick={() => {
                setTimeWindow('30d');
                setCurrentPage(1);
              }}
            >
              30 Days
            </button>
          </div>

          <button
            type="button"
            className="kpi-brand-logo-badge"
            onClick={() => redirectToMainApp()}
            title="Back to WMD Hub"
            aria-label="Back to WMD Hub"
            style={{ cursor: 'pointer' }}
          >
            <img src={wmdLogo} alt="WMD" className="kpi-brand-logo-img" />
          </button>
        </div>
      </header>

      {/* 2. Fixed 4x2 Balanced Grid (8 cards per page; partial last page keeps exact 4-col x 2-row card sizing) */}
      <div className="kpi-five-cards-grid">
        <section className="kpi-managers-row" aria-label="Team KPI Scorecards">
          {visibleStats.map((stat, localIdx) => {
            const globalIdx = startIndex + localIdx;
            const rankMedal =
              globalIdx === 0 ? '🥇' : globalIdx === 1 ? '🥈' : globalIdx === 2 ? '🥉' : '🏅';
            const isMe = currentUser.id === stat.manager.id;
            const isSelected = selectedManagerId === stat.manager.id;

            const scoreColorClass =
              stat.hasActiveUrgentPenalty
                ? 'kpi-card--red'
                : stat.totalEvaluated === 0 && stat.totalRated === 0
                ? 'kpi-card--neutral'
                : stat.overallKpi >= 85
                ? 'kpi-card--green'
                : stat.overallKpi >= 70
                ? 'kpi-card--amber'
                : 'kpi-card--red';

            const onTimePct =
              stat.totalAssigned > 0
                ? Math.round((stat.onTimeCount / stat.totalAssigned) * 100)
                : 0;
            const latePct =
              stat.totalAssigned > 0
                ? Math.round((stat.lateCount / stat.totalAssigned) * 100)
                : 0;
            const overduePct =
              stat.totalAssigned > 0
                ? Math.round((stat.overdueCount / stat.totalAssigned) * 100)
                : 0;
            const inProgressPct =
              stat.totalAssigned > 0
                ? Math.max(0, 100 - onTimePct - latePct - overduePct)
                : 0;

            return (
              <div
                key={stat.manager.id}
                className={`kpi-uniform-card kpi-mgr-box ${scoreColorClass} ${
                  isSelected ? 'kpi-mgr-box--selected' : ''
                } ${isMe ? 'kpi-mgr-box--me' : ''}`}
                onClick={() =>
                  setSelectedManagerId((prev) =>
                    prev === stat.manager.id ? 'ALL' : stat.manager.id
                  )
                }
                title={isMe ? `${stat.manager.name} (You)` : stat.manager.name}
              >
                {/* Card Header: Profile Left, Rank Bubble Right */}
                <div className="mgr-box-top">
                  <div className="mgr-profile-inline">
                    <div className="mgr-avatar">{stat.manager.avatarInitials}</div>
                    <div className="mgr-meta-col">
                      <div className="mgr-name-line">
                        <span className="mgr-name">{stat.manager.name}</span>
                        {isMe && <span className="mgr-you-tag">You</span>}
                        {stat.hasActiveUrgentPenalty && (
                          <span
                            className="mgr-urgent-penalty-pill"
                            title="Active urgent query pending: 50% KPI penalty applied until completed"
                          >
                            🚨 -50% Urgent
                          </span>
                        )}
                      </div>
                      <span className="mgr-role-text">
                        {stat.manager.roleLabel || 'Team Member'}
                      </span>
                    </div>
                  </div>

                  <div className="mgr-rank-pill">
                    <span className="rank-emoji">{rankMedal}</span>
                    <span className="rank-text">#{globalIdx + 1}</span>
                  </div>
                </div>

                {/* Dual Metrics Showcase: Overall KPI (Left) + Completed / Received (Right) */}
                <div className="mgr-score-block">
                  <div className="mgr-score-primary">
                    <div className="mgr-score-topline">
                      <span className="score-number">{stat.overallKpi}%</span>
                      {stat.hasActiveUrgentPenalty ? (
                        <span className="mgr-score-tag mgr-score-tag--penalty" title="Overall KPI reduced by 50% due to active urgent query">
                          🚨 50% Penalty
                        </span>
                      ) : (
                        <span className="mgr-score-tag">Overall KPI</span>
                      )}
                    </div>
                    <span className="score-caption">
                      {stat.hasActiveUrgentPenalty ? 'Reduced by 50% (Urgent)' : 'Overall KPI Score'}
                    </span>
                  </div>

                  <div className="mgr-completion-secondary">
                    <div className="mgr-score-topline">
                      <span className="completion-number">
                        {stat.completedCount}
                        <span className="completion-slash">/</span>
                        {stat.totalAssigned}
                      </span>
                      <span className="mgr-completion-tag">
                        {stat.completionRate}% Done
                      </span>
                    </div>
                    <span className="score-caption">Completed / Received</span>
                  </div>
                </div>

                {/* Sub-Metric Component Badge: Turnaround SLA Score (Average Rating hidden from display) */}
                <div className="mgr-pillars-row">
                  <div
                    className="mgr-pillar-box mgr-pillar-box--full"
                    title="Turnaround SLA Score: On-time (+1.0 pt), Late (+0.5 pt), Overdue (0.0 pt) against target deadline"
                  >
                    <div className="mgr-pillar-info">
                      <span className="mgr-pillar-title">Turnaround Score</span>
                      <span className="mgr-pillar-sub">
                        {stat.totalEvaluated === 0
                          ? '0 / 0'
                          : `${stat.earnedPoints}/${stat.totalEvaluated}`}{' '}
                        pts
                      </span>
                    </div>
                    <span className="mgr-pillar-value">{stat.turnaroundKpi}%</span>
                  </div>
                </div>

                {/* Distribution Segmented Bar */}
                <div className="mgr-metrics-group">
                  <div className="mgr-progress-track" title="On-Time | Late | Overdue | In-Progress">
                    <div
                      className="progress-seg progress-seg--ontime"
                      style={{ width: `${onTimePct}%` }}
                      title={`On-time: ${stat.onTimeCount}`}
                    />
                    <div
                      className="progress-seg progress-seg--late"
                      style={{ width: `${latePct}%` }}
                      title={`Late: ${stat.lateCount}`}
                    />
                    <div
                      className="progress-seg progress-seg--overdue"
                      style={{ width: `${overduePct}%` }}
                      title={`Overdue: ${stat.overdueCount}`}
                    />
                    <div
                      className="progress-seg progress-seg--inprog"
                      style={{ width: `${inProgressPct}%` }}
                      title={`In Progress: ${stat.inProgressCount}`}
                    />
                  </div>

                  {/* 3 Clear Stat Capsules: On-Time, Late, and Overdue */}
                  <div className="mgr-stats-capsules">
                    <div className="stat-capsule stat-capsule--ontime" title="Queries completed within target deadline (+1.0 pt)">
                      <span className="capsule-num">⚡ {stat.onTimeCount}</span>
                      <span className="capsule-lbl">On-Time</span>
                    </div>
                    <div className="stat-capsule stat-capsule--late" title="Queries completed after target deadline (+0.5 pt)">
                      <span className="capsule-num">⏱️ {stat.lateCount}</span>
                      <span className="capsule-lbl">Late</span>
                    </div>
                    <div className="stat-capsule stat-capsule--overdue" title="Queries pending past target deadline (0.0 pt penalty)">
                      <span className="capsule-num">⚠️ {stat.overdueCount}</span>
                      <span className="capsule-lbl">Overdue</span>
                    </div>
                  </div>
                </div>

                {/* Turnaround Speed & Context Footer Strip */}
                <div className="mgr-speed-strip">
                  <div className="mgr-speed-item">
                    <span className="speed-lbl">Avg Response:</span>
                    <span className="speed-val-pill">
                      {stat.avgManagerTurnaroundHours !== null
                        ? `${stat.avgManagerTurnaroundHours}h`
                        : '—'}
                    </span>
                  </div>
                  <span className="mgr-footer-counts">
                    {stat.completedCount} completed · {stat.overdueCount} overdue · {stat.totalAssigned} received
                  </span>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};
